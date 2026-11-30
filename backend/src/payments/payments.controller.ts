import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentFailureDto } from './dto/payment-failure.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { PaymentsService } from './payments.service';

@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('order/:billId')
  createOrder(@Param('billId', ParseIntPipe) billId: number) {
    return this.payments.createOrder(billId);
  }

  @Post('verify')
  verify(@Body() dto: VerifyPaymentDto) {
    return this.payments.verify(dto);
  }

  @Post('failure')
  recordFailure(@Body() dto: PaymentFailureDto) {
    return this.payments.recordFailure(dto.razorpay_order_id, dto.status);
  }

  @Get('bill/:billId')
  history(@Param('billId', ParseIntPipe) billId: number) {
    return this.payments.history(billId);
  }
}
