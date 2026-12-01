import mongoose from 'mongoose';
import {
	deleteUserById,
	getUsersForPrincipal,
	updateUserById
} from '../models/users.js';

const profileFields = new Set(['name', 'username', 'email']);

const canManageUser = (req) =>
	req.user.role === 'admin' || req.user.id === req.params.id;

const canUpdateSession = (req) => req.user.id === req.params.id;

export async function listUsers(req, res) {
	try {
		const users = await getUsersForPrincipal(req.user);
		return res.status(200).json(users);
	} catch (error) {
		console.error('Error fetching users:', error);
		return res.status(500).json({ error: 'Failed to fetch users' });
	}
}

export async function updateUser(req, res) {
	if (!canManageUser(req)) {
		return res.status(403).json({ error: 'Forbidden' });
	}
	if (!mongoose.isValidObjectId(req.params.id)) {
		return res.status(400).json({ error: 'Invalid user ID' });
	}

	const updates = req.body;
	if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
		return res.status(400).json({ error: 'A profile update object is required' });
	}

	const updateFields = Object.keys(updates);
	if (updateFields.length === 0 || updateFields.some((field) => !profileFields.has(field))) {
		return res.status(400).json({ error: 'Only name, username, and email may be updated' });
	}

	try {
		const user = await updateUserById(req.params.id, updates);
		if (!user) {
			return res.status(404).json({ error: 'User not found' });
		}

		if (canUpdateSession(req)) {
			req.session.user.name = user.name;
			req.session.user.username = user.username;
			req.session.user.email = user.email;
			return req.session.save((error) => {
				if (error) {
					console.error('Error saving updated user session:', error);
					return res.status(500).json({ error: 'Failed to update session' });
				}
				return res.status(200).json(user);
			});
		}

		return res.status(200).json(user);
	} catch (error) {
		if (error.code === 11000) {
			return res.status(409).json({ error: 'Username or email is already in use' });
		}
		if (error.name === 'ValidationError' || error.name === 'CastError') {
			return res.status(400).json({ error: error.message });
		}

		console.error('Error updating user:', error);
		return res.status(500).json({ error: 'Failed to update user' });
	}
}

export async function deleteUser(req, res) {
	if (!canManageUser(req)) {
		return res.status(403).json({ error: 'Forbidden' });
	}
	if (!mongoose.isValidObjectId(req.params.id)) {
		return res.status(400).json({ error: 'Invalid user ID' });
	}

	try {
		const user = await deleteUserById(req.params.id);
		if (!user) {
			return res.status(404).json({ error: 'User not found' });
		}

		if (canUpdateSession(req)) {
			return req.session.destroy((error) => {
				if (error) {
					console.error('Error destroying deleted user session:', error);
					return res.status(500).json({ error: 'Failed to end user session' });
				}
				res.clearCookie('connect.sid');
				return res.status(204).end();
			});
		}

		return res.status(204).end();
	} catch (error) {
		console.error('Error deleting user:', error);
		return res.status(500).json({ error: 'Failed to delete user' });
	}
}
