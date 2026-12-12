import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { City, CitySchema } from '../cities/city.schema'
import { OneWayFee, OneWayFeeSchema } from '../one-way-fees/one-way-fee.schema'
import { PromoCode, PromoCodeSchema } from '../promo-codes/promo-code.schema'
import { User, UserSchema } from '../users/user.schema'
import { Vehicle, VehicleSchema } from '../vehicles/vehicle.schema'
import { Booking, BookingSchema } from './booking.schema'
import { BookingsCronService } from './bookings-cron.service'
import { BookingsController } from './bookings.controller'
import { BookingsService } from './bookings.service'

@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: Booking.name, schema: BookingSchema },
			{ name: Vehicle.name, schema: VehicleSchema },
			{ name: User.name, schema: UserSchema },
			{ name: City.name, schema: CitySchema },
			{ name: OneWayFee.name, schema: OneWayFeeSchema },
			{ name: PromoCode.name, schema: PromoCodeSchema },
		]),
	],
	controllers: [BookingsController],
	providers: [BookingsService, BookingsCronService],
})
export class BookingsModule {}
