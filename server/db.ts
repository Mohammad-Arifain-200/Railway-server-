import mongoose from 'mongoose';

declare global {
  var __brMongoConnectPromise: Promise<boolean> | undefined;
  var __brMongoLastError: string | undefined;
}

/**
 * Safely URL-encodes unescaped characters (such as '@' or '#') inside the password
 * portion of a mongodb:// or mongodb+srv:// connection URI.
 */
export function normalizeMongoUri(rawUri: string): string {
  const trimmed = rawUri.trim().replace(/^["']|["']$/g, '').trim();
  if (!trimmed) return '';

  const schemeMatch = trimmed.match(/^(mongodb(?:\+srv)?:\/\/)(.+)$/i);
  if (!schemeMatch) return trimmed;

  const scheme = schemeMatch[1];
  const rest = schemeMatch[2];

  // Match credentials + host seedlist + optional /db?query without letting '/' or '?' in password split early
  const hostMatch = rest.match(
    /^(?:(.*)@)?((?:[A-Za-z0-9-]+\.)*[A-Za-z0-9-]+(?::\d+)?(?:,(?:[A-Za-z0-9-]+\.)*[A-Za-z0-9-]+(?::\d+)?)*)([/?].*)?$/
  );

  let authority = '';
  let tail = '';
  if (hostMatch) {
    const [, maybeUserInfo, hosts, rawTail] = hostMatch;
    authority = maybeUserInfo !== undefined ? `${maybeUserInfo}@${hosts}` : hosts;
    tail = rawTail || '';
  } else {
    const pathStartIdx = rest.search(/[/?]/);
    authority = pathStartIdx === -1 ? rest : rest.slice(0, pathStartIdx);
    tail = pathStartIdx === -1 ? '' : rest.slice(pathStartIdx);
  }

  // Add default database name if omitted (e.g. ...mongodb.net/ or ...mongodb.net?retryWrites=true)
  if (!tail || tail === '/' || tail.startsWith('?')) {
    const queryPart = tail.startsWith('?') ? tail : '';
    tail = `/bangladesh_railway${queryPart}`;
  } else if (tail.startsWith('/?')) {
    tail = `/bangladesh_railway${tail.slice(1)}`;
  }

  // Split credentials from hosts using the LAST '@' in authority
  const lastAtIdx = authority.lastIndexOf('@');
  if (lastAtIdx === -1) {
    return `${scheme}${authority}${tail}`;
  }

  const userInfo = authority.slice(0, lastAtIdx);
  const hosts = authority.slice(lastAtIdx + 1);
  const colonIdx = userInfo.indexOf(':');
  if (colonIdx === -1) {
    return `${scheme}${authority}${tail}`;
  }

  const rawUser = userInfo.slice(0, colonIdx);
  const rawPass = userInfo.slice(colonIdx + 1);

  const safeEncode = (val: string) => {
    try {
      return encodeURIComponent(decodeURIComponent(val));
    } catch {
      return encodeURIComponent(val);
    }
  };

  return `${scheme}${safeEncode(rawUser)}:${safeEncode(rawPass)}@${hosts}${tail}`;
}

export async function connectDB(): Promise<boolean> {
  if (mongoose.connection.readyState === 1) {
    globalThis.__brMongoLastError = undefined;
    return true;
  }

  const rawUri = process.env.MONGODB_URI?.trim();
  if (!rawUri) {
    globalThis.__brMongoLastError = 'MONGODB_URI environment variable is not set.';
    return false;
  }

  if (/<db_username>|<db_password>|<username>|<password>/i.test(rawUri)) {
    globalThis.__brMongoLastError =
      'MONGODB_URI contains placeholder text (<db_username>/<db_password>). Replace with your MongoDB Atlas credentials.';
    console.warn(`[DB] ${globalThis.__brMongoLastError} Using in-memory repository.`);
    return false;
  }

  if (globalThis.__brMongoConnectPromise) {
    return globalThis.__brMongoConnectPromise;
  }

  const uri = normalizeMongoUri(rawUri);

  globalThis.__brMongoConnectPromise = (async () => {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
        maxPoolSize: 10,
      });
      const ready = mongoose.connection.readyState === 1;
      if (ready) {
        globalThis.__brMongoLastError = undefined;
        console.log('[DB] Connected cleanly to MongoDB via Mongoose.');
      }
      return ready;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown connection error';
      globalThis.__brMongoLastError = message.replace(/mongodb(?:\+srv)?:\/\/[^@\s]+@/gi, 'mongodb://***:***@');
      console.warn(`[DB] MongoDB unavailable (${globalThis.__brMongoLastError}). Running with in-memory repository.`);
      return false;
    } finally {
      globalThis.__brMongoConnectPromise = undefined;
    }
  })();

  return globalThis.__brMongoConnectPromise;
}

export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export function getMongoError(): string | null {
  return globalThis.__brMongoLastError || null;
}

export function getMongoDb() {
  if (!isMongoConnected()) return null;
  return mongoose.connection.db || null;
}
