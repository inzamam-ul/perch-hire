import {
  S3Client,
  PutObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3';

/**
 * CV file storage. Locally this talks to Silo (MinIO-compatible, in docker
 * compose); in production the SAME code talks to real AWS S3 — just remove
 * S3_ENDPOINT from the environment and use IAM credentials + region.
 * forcePathStyle is required by local S3-compatible storage; AWS S3 uses virtual-hosted style.
 */
const isLocal = Boolean(process.env.S3_ENDPOINT);

const client = new S3Client({
  endpoint: process.env.S3_ENDPOINT || undefined,
  region: process.env.S3_REGION || 'us-east-1',
  forcePathStyle: isLocal,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY || 'minioadmin',
    secretAccessKey: process.env.S3_SECRET_KEY || 'minioadmin',
  },
});

const BUCKET = process.env.S3_BUCKET || 'cvs';
let bucketChecked = false;

async function ensureBucket() {
  if (bucketChecked) return;
  try {
    await client.send(new HeadBucketCommand({ Bucket: BUCKET }));
  } catch {
    await client.send(new CreateBucketCommand({ Bucket: BUCKET }));
  }
  bucketChecked = true;
}

export async function uploadCv(key: string, body: Buffer): Promise<string> {
  await ensureBucket();
  await client.send(
    new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: 'application/pdf' }),
  );
  return key;
}
