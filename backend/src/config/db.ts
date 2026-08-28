import mongoose from 'mongoose';
import logger from '../utils/logger';

const MAX_RETRIES=5;
const RETRY_DELAY_MS=3000;

export async function connectDB(): Promise<void>{
  const uri=process.env.MONGODB_URI;
  if(!uri){
    throw new Error('MONGODB_URI environment variable is not set.');
  }

  mongoose.connection.on('connected',()=>
    logger.info('MongoDB connected',{ uri: uri.replace(/\/\/.*@/, '//***@') }),
  );
  mongoose.connection.on('disconnected',()=>
    logger.warn('MongoDB disconnected — attempting reconnect'),
  );
  mongoose.connection.on('error',(err: Error)=>
    logger.error('MongoDB connection error',{ error: err.message }),
  );

  for(let attempt=1; attempt <=MAX_RETRIES; attempt++){
    try{
      await mongoose.connect(uri,{
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        tls: true,
        tlsAllowInvalidCertificates: false,
      });
      return;
    } catch(err){
      logger.error(`MongoDB connection attempt ${attempt} failed`,{
        error:(err as Error).message,
      });
      if(attempt===MAX_RETRIES){
        throw new Error(`Failed to connect to MongoDB after ${MAX_RETRIES} attempts.`);
      }
      await new Promise((r)=> setTimeout(r, RETRY_DELAY_MS));
    }
  }
}

export async function disconnectDB(): Promise<void>{
  await mongoose.disconnect();
  logger.info('MongoDB disconnected cleanly');
}
