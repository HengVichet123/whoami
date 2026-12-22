import { Component, type ReactNode } from 'react'
/* If one model fails to load, leave that one out instead of losing the whole room. */
export default class Skip extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  render() { return this.state.bad ? null : this.props.children }
}
