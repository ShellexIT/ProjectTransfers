/* eslint-disable no-unused-vars */
import { isAxiosError } from './axiosUtils';
import type { ErrorResponse } from './axiosUtils';

// Function for handling the "request password reset" flow
// export async function handlerRequestPasswordReset(
//   handler: (email: string) => Promise<unknown>,
//   email: string,
//   setError: (error: string) => void,
//   setMessage: (message: string) => void,
//   navigate: (path: string) => void
// ) {
//   try {
//     const data = await handler(email);
//     const message = (data as { message?: string })?.message ?? 'Reset instructions sent!';
//     setMessage(message);
//     setTimeout(() => navigate('/reset-password'), 2000);
//   } catch (err: unknown) {
//     if (isAxiosError<ErrorResponse>(err)) {
//       setError(err.response?.data?.error ?? 'Request failed');
//     } else if (err instanceof Error) {
//       setError(err.message);
//     } else {
//       setError('An unknown error occurred.');
//     }
//   }
// }

// Function for handling the "reset password" flow
export async function handlerResetPassword(
  handler: (code: string, newPassword: string) => Promise<{ message?: string }>,
  _code: string,
  _newPassword: string,
  _setError: (error: string) => void,
  _setMessage: (message: string) => void,
  _navigate: (path: string) => void
) {
  try {
    const data = await handler(_code, _newPassword);
    _setMessage(data.message ?? 'Password reset successful!');
    setTimeout(() => _navigate('/login'), 2000); // Redirect to login after reset
  } catch (err: unknown) {
    if (isAxiosError<ErrorResponse>(err)) {
      _setError(err.response?.data?.error ?? 'Request failed');
    } else if (err instanceof Error) {
      _setError(err.message);
    } else {
      _setError('An unknown error occurred');
    }
  }
}
