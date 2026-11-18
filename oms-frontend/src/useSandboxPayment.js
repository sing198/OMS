import { useEffect, useState } from 'react';
import axios from 'axios';

const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080';

export default function useSandboxPayment() {
  const [availability, setAvailability] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${baseUrl}/payment/config`, { signal: controller.signal, timeout: 5000 })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setAvailability(data?.sandbox_enabled === true ? 'enabled' : 'disabled');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setAvailability('unavailable');
      });
    return () => controller.abort();
  }, []);

  return availability;
}
