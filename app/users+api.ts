import {
  findUserByPhone,
  recordUserLogin,
  updateUserDetails,
  UserValidationError,
} from '@/src/services/userStore';

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new UserValidationError('Invalid JSON request body.');
  }
  if (!isObject(body)) {
    throw new UserValidationError('Request body must be a JSON object.');
  }
  return body;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const phone = url.searchParams.get('phone');
  if (!phone) {
    return Response.json(
      { error: 'Query parameter "phone" is required.' },
      { status: 400 }
    );
  }
  try {
    const user = await findUserByPhone(phone);
    if (!user) {
      return Response.json({ error: 'User not found.' }, { status: 404 });
    }
    return Response.json({ user }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof UserValidationError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    return Response.json({ error: 'Could not read user data.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const { user, created } = await recordUserLogin({
      name: body.name,
      phone: body.phone,
    });
    return Response.json(
      { user, created },
      { status: created ? 201 : 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    if (err instanceof UserValidationError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    return Response.json({ error: 'Could not save user login details.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await updateUserDetails({
      name: body.name,
      phone: body.phone,
    });
    if (!user) {
      return Response.json({ error: 'User not found.' }, { status: 404 });
    }
    return Response.json({ user }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof UserValidationError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    return Response.json({ error: 'Could not update user details.' }, { status: 500 });
  }
}
