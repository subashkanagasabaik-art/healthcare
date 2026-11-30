import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import * as bcrypt from 'bcrypt';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppModule } from './app.module';
import { User } from './entities/user.entity';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const users = app.get<Repository<User>>(getRepositoryToken(User));
    const email = process.env.SEED_ADMIN_EMAIL || 'admin@example.com';
    const existing = await users.findOne({ where: { email } });
    if (existing) {
      console.log(`Admin account already exists: ${email}`);
    } else {
      const password = process.env.SEED_ADMIN_PASSWORD;
      if (!password || password.length < 8) throw new Error('Set SEED_ADMIN_PASSWORD (at least 8 characters) before seeding.');
      await users.save(users.create({ name: 'Administrator', email, password: await bcrypt.hash(password, 12) }));
      console.log(`Admin account created: ${email}`);
    }
  } finally {
    await app.close();
  }
}

void seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
