import { IsIn, IsString, MinLength } from 'class-validator';
import { PaymentStatus } from '../../entities/payment.entity';

export class PaymentFailureDto {
  @IsString()
  @MinLength(5)
  razorpay_order_id: string;

  @IsIn([PaymentStatus.Failed, PaymentStatus.Cancelled])
  status: PaymentStatus.Failed | PaymentStatus.Cancelled;
}
