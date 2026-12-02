const usersList = document.getElementById('users-list');
const userCardTemplate = document.getElementById('user-card-template');
const userEditTemplate = document.getElementById('user-edit-template');

if (usersList && userCardTemplate && userEditTemplate) {
    const loadingMessage = document.getElementById('users-loading');
    const errorMessage = document.getElementById('users-error');
    const emptyMessage = document.getElementById('users-empty');
    const currentUserId = usersList.dataset.currentUserId;
    let users = [];

    const roleName = (user) => typeof user.role === 'object' ? user.role?.name : user.role;

    const createUserCard = (user) => {
        const card = userCardTemplate.content.cloneNode(true);
        const root = card.querySelector('.user-card');
        root.dataset.userId = user._id;
        card.querySelector('[data-field="name"]').textContent = user.name;
        card.querySelector('[data-field="role"]').textContent = roleName(user) || 'Unknown';
        card.querySelector('[data-field="username"]').textContent = user.username;
        card.querySelector('[data-field="email"]').textContent = user.email;
        return card;
    };

    const renderUsers = () => {
        const fragment = document.createDocumentFragment();
        users.forEach((user) => fragment.appendChild(createUserCard(user)));
        usersList.replaceChildren(fragment);
        emptyMessage.hidden = users.length !== 0;
    };

    const loadUsers = async () => {
        try {
            const response = await fetch('/api/users');
            if (!response.ok) {
                throw new Error(`Failed to load users (${response.status})`);
            }
            users = await response.json();
            renderUsers();
        } catch (error) {
            errorMessage.hidden = false;
            errorMessage.textContent = 'Unable to load users right now. Please try again.';
        } finally {
            loadingMessage.hidden = true;
        }
    };

    const readError = async (response) => {
        try {
            const payload = await response.json();
            return payload.error || `Request failed (${response.status})`;
        } catch (error) {
            return `Request failed (${response.status})`;
        }
    };

    const openEditor = (card, user) => {
        const editor = userEditTemplate.content.cloneNode(true);
        const root = editor.querySelector('.user-edit-card');
        root.dataset.userId = user._id;
        editor.querySelector('[name="id"]').value = user._id;
        editor.querySelector('[name="name"]').value = user.name;
        editor.querySelector('[name="username"]').value = user.username;
        editor.querySelector('[name="email"]').value = user.email;
        card.replaceWith(editor);
        root.querySelector('[name="name"]').focus();
    };

    const deleteUser = async (userId, user) => {
        if (!window.confirm(`Delete ${user.name}? This cannot be undone.`)) {
            return;
        }

        try {
            const response = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
                method: 'DELETE'
            });
            if (!response.ok) {
                throw new Error(await readError(response));
            }

            if (userId === currentUserId) {
                window.location.assign('/login');
                return;
            }

            users = users.filter((candidate) => candidate._id !== userId);
            renderUsers();
        } catch (error) {
            errorMessage.hidden = false;
            errorMessage.textContent = error.message;
        }
    };

    usersList.addEventListener('click', (event) => {
        const button = event.target.closest('[data-action]');
        if (!button) return;

        const card = button.closest('[data-user-id]');
        if (!card) return;

        const userId = card.dataset.userId;
        const user = users.find((candidate) => candidate._id === userId);
        if (!user) return;

        if (button.dataset.action === 'edit') {
            openEditor(card, user);
        }

        if (button.dataset.action === 'cancel') {
            card.replaceWith(createUserCard(user));
        }

        if (button.dataset.action === 'delete') {
            deleteUser(userId, user);
        }
    });

    usersList.addEventListener('submit', async (event) => {
        const form = event.target.closest('.user-edit-form');
        if (!form) return;
        event.preventDefault();

        const card = form.closest('[data-user-id]');
        const userId = form.elements.id.value;
        const errorEl = form.querySelector('.user-edit-error');
        const updates = {
            name: form.elements.name.value.trim(),
            username: form.elements.username.value.trim(),
            email: form.elements.email.value.trim()
        };

        try {
            const response = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates)
            });

            if (!response.ok) {
                throw new Error(await readError(response));
            }

            const updatedUser = await response.json();
            users = users.map((user) => user._id === userId ? updatedUser : user);
            card.replaceWith(createUserCard(updatedUser));
        } catch (error) {
            errorEl.hidden = false;
            errorEl.textContent = error.message;
        }
    });

    loadUsers();
}
