import { Injectable } from '@nestjs/common'
import { ThrottlerGuard } from '@nestjs/throttler'

@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
	protected getTracker(req: Record<string, any>): Promise<string> {
		const ip = req.ips?.length ? req.ips[0] : req.ip
		const rawEmail = req.body?.email
		const email =
			typeof rawEmail === 'string' ? rawEmail.toLowerCase().trim() : 'unknown'

		return Promise.resolve(`${ip}-${email}`)
	}
}
