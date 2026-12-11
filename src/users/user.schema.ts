import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { randomUUID } from 'crypto'
import { Document } from 'mongoose'

export type UserDocument = User & Document

@Schema({
	timestamps: true,
	versionKey: false,
})
export class User {
	@Prop({
		type: String,
		default: () => randomUUID(),
	})
	_id!: string

	@Prop({
		required: true,
		unique: true,
		lowercase: true,
		trim: true,
	})
	email!: string

	@Prop({
		required: true,
		select: false,
	})
	password!: string

	@Prop({
		required: true,
		trim: true,
	})
	firstName!: string

	@Prop({
		required: true,
		trim: true,
	})
	lastName!: string

	@Prop({
		required: true,
		type: Date,
	})
	birthDate!: Date

	@Prop({
		required: true,
		unique: true,
		trim: true,
	})
	phoneNumber!: string

	@Prop({
		default: '',
	})
	city!: string

	@Prop({
		enum: ['USER', 'ADMIN', 'FLEET_ADMIN', 'SYSADMIN', 'OWNER'],
		default: 'USER',
	})
	role!: string

	@Prop({
		default: '',
	})
	avatarUrl!: string

	@Prop({
		type: [{ type: String, ref: 'Vehicle' }],
		default: [],
	})
	savedVehicles!: string[]

	@Prop({
		type: String,
		default: null,
		select: false,
	})
	resetCode!: string | null

	@Prop({
		type: Date,
		default: null,
		select: false,
	})
	resetCodeExpires!: Date | null
}

export const UserSchema = SchemaFactory.createForClass(User)
