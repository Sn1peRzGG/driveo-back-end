import {
	type MiddlewareConsumer,
	Module,
	type NestModule,
} from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { MongooseModule } from '@nestjs/mongoose'
import { ScheduleModule } from '@nestjs/schedule'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { AuthModule } from './auth/auth.module'
import { BookingsModule } from './bookings/bookings.module'
import { BrandsModule } from './brands/brands.module'
import { CategoriesModule } from './categories/categories.module'
import { Category, CategorySchema } from './categories/category.schema'
import { CitiesModule } from './cities/cities.module'
import { City, CitySchema } from './cities/city.schema'
import { DevelopmentSeedService } from './common/seed/development-seed.service'
import { ContactsModule } from './contacts/contacts.module'
import { createRequestLogger } from './logs/logger.middleware'
import { LogsModule } from './logs/logs.module'
import { LogsService } from './logs/logs.service'
import { ModelsModule } from './models/models.module'
import { OneWayFee, OneWayFeeSchema } from './one-way-fees/one-way-fee.schema'
import { OneWayFeesModule } from './one-way-fees/one-way-fees.module'
import { PromoCodesModule } from './promo-codes/promocodes.module'
import { User, UserSchema } from './users/user.schema'
import { UsersModule } from './users/users.module'
import { Vehicle, VehicleSchema } from './vehicles/vehicle.schema'
import { VehiclesModule } from './vehicles/vehicles.module'

@Module({
	imports: [
		ConfigModule.forRoot({
			isGlobal: true,
		}),
		ThrottlerModule.forRoot([
			{
				name: 'default',
				ttl: 60000,
				limit: 100,
			},
		]),
		MongooseModule.forRootAsync({
			imports: [ConfigModule],
			inject: [ConfigService],
			useFactory: (configService: ConfigService) => ({
				uri: configService.getOrThrow<string>('DATABASE_URL'),
			}),
		}),
		MongooseModule.forFeature([
			{ name: City.name, schema: CitySchema },
			{ name: Category.name, schema: CategorySchema },
			{ name: Vehicle.name, schema: VehicleSchema },
			{ name: OneWayFee.name, schema: OneWayFeeSchema },
			{ name: User.name, schema: UserSchema },
		]),
		AuthModule,
		UsersModule,
		CategoriesModule,
		CitiesModule,
		OneWayFeesModule,
		VehiclesModule,
		BookingsModule,
		PromoCodesModule,
		ContactsModule,
		BrandsModule,
		ModelsModule,
		LogsModule,
		ScheduleModule.forRoot(),
	],
	providers: [
		DevelopmentSeedService,
		{
			provide: APP_GUARD,
			useClass: ThrottlerGuard,
		},
	],
})
export class AppModule implements NestModule {
	constructor(private readonly logsService: LogsService) {}

	configure(consumer: MiddlewareConsumer) {
		consumer
			.apply(createRequestLogger(this.logsService, { prefix: '/api/v1' }))
			.forRoutes('*')
	}
}
