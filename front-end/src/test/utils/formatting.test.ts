//tests the formatting utilities
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { formatLastOpenedDate } from '../../utils/formatting';

describe('formatLastOpenedDate', () => {
    it('should return the number of days ago for dates within the last week', () => {
        const today = new Date();
        const threeDaysAgo = new Date(today);
        threeDaysAgo.setDate(today.getDate() - 3);
        expect(formatLastOpenedDate(threeDaysAgo.toISOString())).toBe('3 days ago');
    });

    it('should return the date in MM/DD/YYYY format for dates older than a week', () => {
        const oldDate = new Date('2023-01-15T12:00:00Z');
        expect(formatLastOpenedDate(oldDate.toISOString())).toBe('Jan 15, 2023');
    });

    it('should return the number of hours if within 24 hours', () => {
    const today = new Date();
    const fiveHoursAgo = new Date (today);
    fiveHoursAgo.setHours(today.getHours() - 5);
    expect (formatLastOpenedDate(fiveHoursAgo.toISOString())).toBe('5 hours ago');
    });
});