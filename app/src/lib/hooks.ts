import { useMemo } from 'react'
import { useData } from '../store/data'

const THIS_YEAR = new Date().getFullYear()

/** Years present in the invoice sheet (invoice / plan / payment dates), always including this year. */
export function useInvoiceYears() {
  const invoices = useData((s) => s.invoices)
  return useMemo(() => {
    const ys = new Set<number>([THIS_YEAR])
    invoices.forEach((r) => [r.invDate, r.invPlanDate, r.payDate, r.payDueDate].forEach((d) => d && ys.add(+d.slice(0, 4))))
    return [...ys].filter((y) => y > 2015 && y < THIS_YEAR + 6).sort((a, b) => b - a)
  }, [invoices])
}

/** Sales years present in the sales sheet. */
export function useSalesYears() {
  const orders = useData((s) => s.orders)
  return useMemo(() => {
    const ys = new Set<number>([THIS_YEAR])
    orders.forEach((r) => r.salesYear > 2000 && ys.add(r.salesYear))
    return [...ys].sort((a, b) => b - a)
  }, [orders])
}

export function useContractYears() {
  const orders = useData((s) => s.orders)
  return useMemo(() => {
    const ys = new Set<number>([THIS_YEAR])
    orders.forEach((r) => r.endDate && ys.add(+r.endDate.slice(0, 4)))
    return [...ys].filter((y) => y > 2015).sort((a, b) => b - a)
  }, [orders])
}

export function useSalesPeople() {
  const orders = useData((s) => s.orders)
  return useMemo(() => [...new Set(orders.map((r) => r.salesPerson.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [orders])
}
