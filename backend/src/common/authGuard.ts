import { FastifyReply, FastifyRequest } from 'fastify';
import { verifyAccessToken } from '../modules/auth/auth.utils.js';

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: {
      id: string;
      email: string;
    };
  }
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    await reply.code(401).send({ message: 'Missing or invalid authorization header' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const payload = verifyAccessToken(token);
    request.authUser = { id: payload.sub, email: payload.email };
  } catch {
    await reply.code(401).send({ message: 'Invalid or expired access token' });
  }
}
