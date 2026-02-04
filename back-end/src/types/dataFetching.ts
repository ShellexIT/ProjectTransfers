// types/dataFetching.ts
// TypeScript interfaces for data-fetching service API responses

/**
 * Error response format from data-fetching service
 * Returned when operations fail (file not found, invalid params, etc.)
 */
export interface DataFetchingErrorResponse {
  error: string;
  status_code: number;
  timestamp: string;
}

/**
 * Success response from delete-doc endpoint
 */
export interface DataFetchingDeleteResponse {
  message: string;
  filename: string;
  path: string;
}
