// Utility for making requests to the data-fetching service

const DATA_FETCHING_URL = 'http://sda-data-fetching:5000';

export interface DataFetchingParams {
  filename: string;
  relative_path?: string;
}

export async function requestToDataFetching(
  endpoint: string,
  method: 'GET' | 'DELETE',
  params: DataFetchingParams
): Promise<Response> {
  // Build URL with query parameters
  const url = new URL(endpoint, DATA_FETCHING_URL);
  url.searchParams.append('filename', params.filename);
  
  if (params.relative_path) {
    url.searchParams.append('relative_path', params.relative_path);
  }

  // Make request to data-fetching service
  const response = await fetch(url.toString(), {
    method,
    headers: {
      'x-internal-service': 'sda-back-end'
    }
  });

  return response;
}
