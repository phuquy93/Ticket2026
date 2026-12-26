import moment from 'moment-timezone'
import { formatMoney } from './config'

export default {
  ngayGio(value) {
    const m = value ? moment(value) : null
    return m && m.isValid() ? m.format('DD/MM/YYYY HH:mm') : ''
  },
  tien: formatMoney
}
