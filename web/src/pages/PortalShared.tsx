import { Badge, type BadgeProps } from '@fluentui/react-components'
const orderStates: Record<string, [string, BadgeProps['color']]> = {
  pending: ['待支付', 'warning'],
  paid: ['开通中', 'brand'],
  fulfilled: ['已完成', 'success'],
  credited: ['已折抵', 'subtle'],
  canceled: ['已取消', 'subtle'],
  refunded: ['已退款', 'subtle'],
  refunding: ['退款中', 'brand'],
}
export function OrderStatus({ value }: { value: string }) {
  const status = orderStates[value]
  return (
    <Badge appearance="tint" color={status?.[1]}>
      {status?.[0] || value}
    </Badge>
  )
}
