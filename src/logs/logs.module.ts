import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { User, UserSchema } from '../users/user.schema'
import { LogsController } from './logs.controller'
import { LogsService } from './logs.service'
import { AdminLog, AdminLogSchema } from './admin-log.schema'
import { GlobalLog, GlobalLogSchema } from './global-log.schema'

@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: GlobalLog.name, schema: GlobalLogSchema },
			{ name: AdminLog.name, schema: AdminLogSchema },
			{ name: User.name, schema: UserSchema },
		]),
	],
	controllers: [LogsController],
	providers: [LogsService],
	exports: [LogsService],
})
export class LogsModule {}
