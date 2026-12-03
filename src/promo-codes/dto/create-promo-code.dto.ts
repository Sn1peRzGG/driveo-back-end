import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
	IsDateString,
	IsEnum,
	IsInt,
	IsNumber,
	IsNotEmpty,
	IsOptional,
	IsString,
	Max,
	MaxLength,
	Min,
} from 'class-validator'
import { PromoCodeType } from '../promo-code.schema'

export class CreatePromoCodeDto {
	@ApiProperty({
		example: 'SUMMER2026',
		description: 'Unique promo code string',
	})
	@IsString()
	@IsNotEmpty()
	@MaxLength(50)
	code!: string

	@ApiProperty({
		enum: PromoCodeType,
		example: PromoCodeType.GLOBAL,
		description: 'Type of promo code (GLOBAL or PER_VEHICLE)',
	})
	@IsEnum(PromoCodeType)
	@IsNotEmpty()
	type!: PromoCodeType

	@ApiPropertyOptional({
		example: '123e4567-e89b-12d3-a456-426614174000',
		description: 'Vehicle UUIDv4 ID (required if type is PER_VEHICLE)',
	})
	@IsOptional()
	@IsString()
	vehicle?: string

	@ApiProperty({
		example: 15,
		description: 'Discount percentage (0 to 100)',
	})
	@Type(() => Number)
	@IsNumber({ maxDecimalPlaces: 2 })
	@Min(0)
	@Max(100)
	discountPercentage!: number

	@ApiProperty({
		example: '2026-06-01',
		description: 'Promo code start date (YYYY-MM-DD)',
	})
	@IsDateString()
	@IsNotEmpty()
	startDate!: string

	@ApiProperty({
		example: '2026-08-31',
		description: 'Promo code end date (YYYY-MM-DD)',
	})
	@IsDateString()
	@IsNotEmpty()
	endDate!: string

	@ApiPropertyOptional({
		example: 100,
		description: 'Maximum number of uses (0 for unlimited)',
	})
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(0)
	usageLimit?: number
}
