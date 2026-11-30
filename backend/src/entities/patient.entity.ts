import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Bill } from './bill.entity';

export enum PatientGender {
  Male = 'Male',
  Female = 'Female',
  Other = 'Other'
}

@Entity('patients')
export class Patient {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 120 })
  name: string;

  @Column({ type: 'smallint' })
  age: number;

  @Column({ type: 'enum', enum: PatientGender, enumName: 'patient_gender' })
  gender: PatientGender;

  @Column({ length: 30 })
  phone: string;

  @Column({ unique: true, length: 255 })
  email: string;

  @Column({ type: 'text' })
  address: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => Bill, (bill) => bill.patient)
  bills: Bill[];
}
