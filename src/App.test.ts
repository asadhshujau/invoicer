import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import App from './App.vue'

describe('App shell', () => {
  it('shows the app name as the page heading', () => {
    const wrapper = mount(App)
    expect(wrapper.get('h1').text()).toBe('Invoicer')
  })
})
