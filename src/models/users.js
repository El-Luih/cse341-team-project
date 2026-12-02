import User from './schemas/users.js';

const safeUserFields = '-passwordHash -__v';

export async function getUsersForPrincipal(principal) {
	const filter = principal.role === 'admin' ? {} : { _id: principal.id };
	return User.find(filter)
		.select(safeUserFields)
		.populate('role', 'name')
		.sort({ name: 1 })
		.lean();
}

export async function updateUserById(id, updates) {
	return User.findByIdAndUpdate(id, { $set: updates }, {
		new: true,
		runValidators: true
	})
		.select(safeUserFields)
		.populate('role', 'name')
		.lean();
}

export async function deleteUserById(id) {
	return User.findByIdAndDelete(id).select(safeUserFields).lean();
}
