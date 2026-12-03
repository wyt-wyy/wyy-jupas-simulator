/** JUPAS AF years covered by the bundled dataset */
export const AF_YEARS = [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025] as const

export type AfYear = (typeof AF_YEARS)[number]

export const AF_YEAR_LABEL = `${AF_YEARS[0]}–${AF_YEARS[AF_YEARS.length - 1]}`
