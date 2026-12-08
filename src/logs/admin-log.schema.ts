import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { randomUUID } from 'crypto'
import { LOG_RETENTION_SECONDS } from './logs.constants'
import { makeImmutable } from './make-immutable'

@Schema({ versionKey: false, timestamps: false, collection: 'admin_logs' })
export class AdminLog {
	@Prop({ type: String, default: () => randomUUID() })
	_id!: string

	@Prop({ type: String, required: true, index: true })
	actorId!: string

	@Prop({ type: String, required: true })
	actorRole!: string

	@Prop({ type: String, default: '' })
	actorName!: string

	@Prop({ type: String, default: '' })
	actorEmail!: string

	@Prop({ type: String, required: true, index: true })
	action!: string

	@Prop({ type: String, required: true, index: true })
	resource!: string

	@Prop({ type: String })
	resourceId?: string

	@Prop({ type: String, required: true })
	method!: string

	@Prop({ type: String, required: true })
	path!: string

	@Prop({ type: Number, required: true })
	statusCode!: number

	@Prop({ type: Boolean, required: true, index: true })
	success!: boolean

	@Prop({ type: Object })
	details?: unknown

	@Prop({ type: Number, default: 0 })
	fileCount!: number

	@Prop({ type: String })
	ip?: string

	@Prop({ type: String })
	errorMessage?: string

	@Prop({
		type: Date,
		default: () => new Date(),
		index: { expires: LOG_RETENTION_SECONDS },
	})
	createdAt!: Date
}

export const AdminLogSchema = SchemaFactory.createForClass(AdminLog)
makeImmutable(AdminLogSchema)
