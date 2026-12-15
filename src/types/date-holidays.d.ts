/**
 * The parts of `date-holidays` HappyFoo uses. The package's own declarations (through
 * date-holidays-parser) don't parse with TypeScript 5 (`export default namespace`), so tsconfig
 * points the module name here instead.
 */
declare module 'date-holidays' {
  export interface HolidayItem {
    /** 'YYYY-MM-DD hh:mm:ss' in the country's own time zone */
    date: string;
    start: Date;
    end: Date;
    name: string;
    type: 'public' | 'bank' | 'school' | 'optional' | 'observance';
    substitute?: boolean;
  }
  export default class Holidays {
    constructor(country?: string, state?: string);
    getHolidays(year?: number, lang?: string): HolidayItem[];
  }
}
