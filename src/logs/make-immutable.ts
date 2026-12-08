import { Schema } from 'mongoose'

const BLOCKED_OPERATIONS = [
	'updateOne',
	'updateMany',
	'deleteOne',
	'deleteMany',
	'findOneAndUpdate',
	'findOneAndDelete',
	'findOneAndReplace',
	'replaceOne',
] as const

export function makeImmutable(schema: Schema) {
	BLOCKED_OPERATIONS.forEach(operation => {
		schema.pre(operation, function () {
			throw new Error('Logs are read-only')
		})
	})

	schema.pre('deleteOne', { document: true, query: false }, function () {
		throw new Error('Logs are read-only')
	})

	schema.pre('save', function () {
		if (!this.isNew) throw new Error('Logs are read-only')
	})
}
