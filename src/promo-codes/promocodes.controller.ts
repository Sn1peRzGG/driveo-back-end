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
import { Action } from '../auth/casl-ability.factory'
import { CheckPolicies } from '../auth/check-policies.decorator'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { PoliciesGuard } from '../auth/policies.guard'
import { CreatePromoCodeDto } from './dto/create-promo-code.dto'
import { UpdatePromoCodeDto } from './dto/update-promo-code.dto'
import { PromoCodesService } from './promocodes.service'

@ApiTags('Promo Codes')
@Controller('promo-codes')
export class PromoCodesController {
	constructor(private readonly promoCodesService: PromoCodesService) {}

	@Post()
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Create, 'PromoCode'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Create a new promo code (Sysadmin or higher)' })
	@ApiResponse({ status: 201, description: 'Promo code created.' })
	async create(@Body() createPromoCodeDto: CreatePromoCodeDto) {
		return this.promoCodesService.create(createPromoCodeDto)
	}

	@Get()
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Read, 'PromoCode'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Get all promo codes (Sysadmin or higher)' })
	@ApiResponse({ status: 200, description: 'List of promo codes retrieved.' })
	async findAll() {
		return this.promoCodesService.findAll()
	}

	@Get(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Read, 'PromoCode'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Get promo code by ID (Sysadmin or higher)' })
	@ApiResponse({ status: 200, description: 'Promo code retrieved.' })
	async findById(@Param('id', new ParseUUIDPipe()) id: string) {
		return this.promoCodesService.findById(id)
	}

	@Patch(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Update, 'PromoCode'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Update promo code (Sysadmin or higher)' })
	@ApiResponse({ status: 200, description: 'Promo code updated.' })
	async update(
		@Param('id', new ParseUUIDPipe()) id: string,
		@Body() updatePromoCodeDto: UpdatePromoCodeDto,
	) {
		return this.promoCodesService.update(id, updatePromoCodeDto)
	}

	@Delete(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Delete, 'PromoCode'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Delete promo code (Sysadmin or higher)' })
	@ApiResponse({ status: 200, description: 'Promo code deleted.' })
	async remove(@Param('id', new ParseUUIDPipe()) id: string) {
		return this.promoCodesService.remove(id)
	}
}
