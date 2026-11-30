import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as crypto from 'crypto';
import Razorpay = require('razorpay');
import { DataSource, Not, Repository } from 'typeorm';
import { Bill, BillStatus } from '../entities/bill.entity';
import { Payment, PaymentStatus } from '../entities/payment.entity';

@Injectable()
export class PaymentsService {
  private readonly razorpay: Razorpay | null;
  private readonly keyId: string;
  private readonly keySecret: string;

  constructor(
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
    @InjectRepository(Bill) private readonly bills: Repository<Bill>,
    @InjectRepository(Payment) private readonly payments: Repository<Payment>
  ) {
    this.keyId = this.config.get<string>('RAZORPAY_KEY_ID', '');
    this.keySecret = this.config.get<string>('RAZORPAY_KEY_SECRET', '');
    this.razorpay = this.keyId && this.keySecret
      ? new Razorpay({ key_id: this.keyId, key_secret: this.keySecret })
      : null;
  }

  async createOrder(billId: number) {
    if (!this.razorpay) throw new ServiceUnavailableException('Razorpay is not configured. Add test credentials to the backend environment.');
    const razorpay = this.razorpay;
    return this.dataSource.transaction(async (manager) => {
      const bill = await manager.findOne(Bill, { where: { id: billId }, lock: { mode: 'pessimistic_write' } });
      if (!bill) throw new NotFoundException('Bill not found');
      if (bill.status === BillStatus.Paid) throw new ConflictException('This bill has already been paid');

      const amountInPaise = Math.round(Number(bill.totalAmount) * 100);
      if (!Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
        throw new ConflictException('Bill amount is invalid');
      }

      const activePayment = await manager.findOne(Payment, {
        where: { billId: bill.id, status: PaymentStatus.Created }
      });
      if (activePayment) {
        return { orderId: activePayment.razorpayOrderId, keyId: this.keyId, amount: amountInPaise, currency: 'INR', billId: bill.id };
      }

      let order: { id: string };
      try {
        order = await razorpay.orders.create({
          amount: amountInPaise,
          currency: 'INR',
          receipt: `bill_${bill.id}_${Date.now()}`
        });
      } catch {
        throw new ServiceUnavailableException('Unable to create a Razorpay order. Check the test credentials and try again.');
      }

      await manager.save(Payment, manager.create(Payment, {
        billId: bill.id,
        razorpayOrderId: order.id,
        amount: bill.totalAmount,
        status: PaymentStatus.Created
      }));
      bill.status = BillStatus.Pending;
      await manager.save(bill);
      return { orderId: order.id, keyId: this.keyId, amount: amountInPaise, currency: 'INR', billId: bill.id };
    });
  }

  async verify(dto: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
    const payment = await this.payments.findOne({ where: { razorpayOrderId: dto.razorpay_order_id } });
    if (!payment) throw new NotFoundException('Payment order not found');
    if (!this.keySecret) throw new ServiceUnavailableException('Razorpay is not configured');
    const expected = crypto.createHmac('sha256', this.keySecret)
      .update(`${dto.razorpay_order_id}|${dto.razorpay_payment_id}`)
      .digest('hex');
    const suppliedBuffer = Buffer.from(dto.razorpay_signature, 'hex');
    const expectedBuffer = Buffer.from(expected, 'hex');
    if (suppliedBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) {
      await this.markUnverifiedPayment(payment, dto.razorpay_payment_id);
      throw new UnauthorizedException('Payment signature verification failed');
    }

    return this.dataSource.transaction(async (manager) => {
      const currentPayment = await manager.findOne(Payment, {
        where: { id: payment.id },
        lock: { mode: 'pessimistic_write' }
      });
      const bill = await manager.findOne(Bill, {
        where: { id: payment.billId },
        lock: { mode: 'pessimistic_write' }
      });
      if (!currentPayment || !bill) throw new NotFoundException('Payment or bill not found');
      if (currentPayment.status === PaymentStatus.Paid) return { message: 'Payment already verified', status: BillStatus.Paid };

      currentPayment.razorpayPaymentId = dto.razorpay_payment_id;
      currentPayment.razorpaySignature = dto.razorpay_signature;
      currentPayment.status = PaymentStatus.Paid;
      bill.status = BillStatus.Paid;
      await manager.save(currentPayment);
      await manager.save(bill);
      await manager.update(
        Payment,
        { billId: bill.id, status: PaymentStatus.Created, id: Not(currentPayment.id) },
        { status: PaymentStatus.Cancelled }
      );
      return { message: 'Payment verified successfully', status: bill.status };
    });
  }

  async recordFailure(orderId: string, status: PaymentStatus.Failed | PaymentStatus.Cancelled) {
    const payment = await this.payments.findOne({ where: { razorpayOrderId: orderId } });
    if (!payment) throw new NotFoundException('Payment order not found');
    await this.dataSource.transaction(async (manager) => {
      const currentPayment = await manager.findOne(Payment, {
        where: { id: payment.id },
        lock: { mode: 'pessimistic_write' }
      });
      const bill = await manager.findOne(Bill, {
        where: { id: payment.billId },
        lock: { mode: 'pessimistic_write' }
      });
      if (!currentPayment || !bill) throw new NotFoundException('Payment or bill not found');
      if (currentPayment.status === PaymentStatus.Paid) throw new ConflictException('A completed payment cannot be changed');
      currentPayment.status = status;
      await manager.save(currentPayment);
      const otherActivePayment = await manager.findOne(Payment, {
        where: { billId: bill.id, status: PaymentStatus.Created, id: Not(currentPayment.id) }
      });
      if (!otherActivePayment && bill.status === BillStatus.Pending) {
        bill.status = status === PaymentStatus.Failed ? BillStatus.Failed : BillStatus.Cancelled;
        await manager.save(bill);
      }
    });
    return { message: `Payment marked ${status.toLowerCase()}` };
  }

  history(billId: number) {
    return this.bills.exist({ where: { id: billId } }).then(async (exists) => {
      if (!exists) throw new NotFoundException('Bill not found');
      return this.payments.find({ where: { billId }, order: { createdAt: 'DESC' } });
    });
  }

  private async markUnverifiedPayment(payment: Payment, paymentId: string) {
    await this.dataSource.transaction(async (manager) => {
      const currentPayment = await manager.findOne(Payment, {
        where: { id: payment.id },
        lock: { mode: 'pessimistic_write' }
      });
      if (!currentPayment || currentPayment.status !== PaymentStatus.Created) return;
      currentPayment.razorpayPaymentId = paymentId;
      currentPayment.status = PaymentStatus.Failed;
      await manager.save(currentPayment);
      const bill = await manager.findOne(Bill, {
        where: { id: payment.billId },
        lock: { mode: 'pessimistic_write' }
      });
      const otherActivePayment = await manager.findOne(Payment, {
        where: { billId: payment.billId, status: PaymentStatus.Created }
      });
      if (bill && !otherActivePayment && bill.status === BillStatus.Pending) {
        bill.status = BillStatus.Failed;
        await manager.save(bill);
      }
    });
  }
}
