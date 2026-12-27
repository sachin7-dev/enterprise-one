import { describe, expect, it, vi, beforeEach } from 'vitest';
import apiClient, { downloadFile, getStoredAuth, setStoredAuth } from '../api/client';
import { formatCurrency, formatDate, formatNumber, formatTimestamp, statusToVariant } from '../utils/formatters';

describe('formatters & client downloadFile/storage helpers', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('formats currency, dates, and status badge variants consistently', () => {
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
    expect(formatCurrency('bad')).toBe('$0.00');
    expect(formatNumber(42050)).toBe('42,050');
    expect(formatNumber('bad')).toBe('0');
    expect(formatDate(null)).toBe('—');
    expect(formatDate('2026-12-27')).toBe('2026-12-27');
    expect(formatTimestamp(null)).toBe('—');
    expect(formatTimestamp('2026-12-27T12:00:00Z')).toContain('2026');
    expect(statusToVariant('PAID')).toBe('success');
    expect(statusToVariant('PENDING')).toBe('warning');
    expect(statusToVariant('CANCELLED')).toBe('danger');
  });

  it('persists and retrieves auth payloads safely even on corrupted JSON', () => {
    localStorage.setItem('enterpriseone-auth', '{not-valid-json');
    expect(getStoredAuth()).toBeNull();

    setStoredAuth({ accessToken: 'a', refreshToken: 'r', user: { username: 'admin' } });
    expect(getStoredAuth()?.user?.username).toBe('admin');

    setStoredAuth(null);
    expect(getStoredAuth()).toBeNull();
  });

  it('downloads blobs through apiClient using content-disposition filename', async () => {
    const createUrlSpy = vi.fn(() => 'blob:mock-url');
    const revokeUrlSpy = vi.fn();
    window.URL.createObjectURL = createUrlSpy;
    window.URL.revokeObjectURL = revokeUrlSpy;

    const clickMock = vi.fn();
    const removeMock = vi.fn();
    const setAttrMock = vi.fn();
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'a') {
        return {
          setAttribute: setAttrMock,
          click: clickMock,
          remove: removeMock,
        };
      }
      return originalCreateElement(tag);
    });
    vi.spyOn(document.body, 'appendChild').mockImplementation(() => {});

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: new Blob(['%PDF-1.4']),
      headers: { 'content-disposition': 'attachment; filename="payslip-42.pdf"' },
    });

    await downloadFile('/payroll/42/payslip', {}, 'fallback.pdf');

    expect(apiClient.get).toHaveBeenCalledWith('/payroll/42/payslip', {
      params: {},
      responseType: 'blob',
    });
    expect(setAttrMock).toHaveBeenCalledWith('download', 'payslip-42.pdf');
    expect(clickMock).toHaveBeenCalled();
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-url');
  });
});
