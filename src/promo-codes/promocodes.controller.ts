import {
	Body,
	Controller,
	Delete,
	Get,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	UseGuards,
} from '@nestjs/common'
import {
	ApiBearerAuth,
	ApiOperation,
	ApiResponse,
	ApiTags,
} from '@nestjs/swagger'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { Roles } from '../auth/roles.decorator'
import { RolesGuard } from '../auth/roles.guard'
import { PromoCodesService } from './promocodes.service'
import { CreatePromoCodeDto } from './dto/create-promo-code.dto'
import { UpdatePromoCodeDto } from './dto/update-promo-code.dto'

@ApiTags('Promo Codes')
@ApiBearerAuth()
@Controller('promo-codes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SYSADMIN', 'OWNER')
export class PromoCodesController {
	constructor(private readonly promoCodesService: PromoCodesService) {}

	@Post()
	@ApiOperation({ summary: 'Create a new promo code (Sysadmin or higher)' })
	@ApiResponse({ status: 201, description: 'Promo code created.' })
	async create(@Body() createPromoCodeDto: CreatePromoCodeDto) {
		return this.promoCodesService.create(createPromoCodeDto)
	}

	@Get()
	@ApiOperation({ summary: 'Get all promo codes (Sysadmin or higher)' })
	@ApiResponse({ status: 200, description: 'List of promo codes retrieved.' })
	async findAll() {
		return this.promoCodesService.findAll()
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get promo code by ID (Sysadmin or higher)' })
	@ApiResponse({ status: 200, description: 'Promo code retrieved.' })
	async findById(@Param('id', new ParseUUIDPipe()) id: string) {
		return this.promoCodesService.findById(id)
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Update promo code (Sysadmin or higher)' })
	@ApiResponse({ status: 200, description: 'Promo code updated.' })
	async update(
		@Param('id', new ParseUUIDPipe()) id: string,
		@Body() updatePromoCodeDto: UpdatePromoCodeDto,
	) {
		return this.promoCodesService.update(id, updatePromoCodeDto)
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Delete promo code (Sysadmin or higher)' })
	@ApiResponse({ status: 200, description: 'Promo code deleted.' })
	async remove(@Param('id', new ParseUUIDPipe()) id: string) {
		return this.promoCodesService.remove(id)
	}
}
