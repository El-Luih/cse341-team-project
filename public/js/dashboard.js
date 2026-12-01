const bookingsList = document.getElementById('my-bookings-list');
const bookingTemplate = document.getElementById('my-booking-template');

if (bookingsList && bookingTemplate) {
    const loadingMessage = document.getElementById('my-bookings-loading');
    const errorMessage = document.getElementById('my-bookings-error');
    const emptyMessage = document.getElementById('my-bookings-empty');

    const loadMyBookings = async () => {
        try {
            const response = await fetch('/api/bookings/mine');
            if (!response.ok) {
                throw new Error(`Failed to load bookings (${response.status})`);
            }

            const bookings = await response.json();
            const fragment = document.createDocumentFragment();

            bookings.forEach((booking) => {
                const card = bookingTemplate.content.cloneNode(true);
                card.querySelector('[data-field="trip"]').textContent = booking.tripId;
                card.querySelector('[data-field="reference"]').textContent = booking.id;
                card.querySelector('[data-field="day"]').textContent = booking.selectedDay;
                card.querySelector('[data-field="ticket"]').textContent = booking.ticketClass;
                card.querySelector('[data-field="passengers"]').textContent = booking.passengers
                    .map((passenger) => `${passenger.firstName} ${passenger.lastName}`)
                    .join(', ');
                card.querySelector('[data-field="created"]').textContent = new Date(booking.createdAt).toLocaleDateString();
                fragment.appendChild(card);
            });

            bookingsList.replaceChildren(fragment);
            emptyMessage.hidden = bookings.length !== 0;
        } catch (error) {
            errorMessage.hidden = false;
            errorMessage.textContent = 'Unable to load your bookings right now. Please try again.';
        } finally {
            loadingMessage.hidden = true;
        }
    };

    loadMyBookings();
}
