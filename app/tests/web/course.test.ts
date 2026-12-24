import { describe, expect, it } from 'vitest'
import { courseForHost, face, isCourseCard, originFor } from '@shared/content'
import { langOf } from '@web/lib/course'

describe('two apps by address (decisions/0007)', () => {
  it('en.<domain> is English Daily, anything else Khmer Daily', () => {
    expect(courseForHost('en.example.com')).toBe('en')
    expect(courseForHost('en.staging.example.com')).toBe('en')
    expect(courseForHost('en.localhost')).toBe('en')
    expect(courseForHost('example.com')).toBe('km')
    expect(courseForHost('staging.example.com')).toBe('km')
    expect(courseForHost('www.example.com')).toBe('km')
    expect(courseForHost('english.example.com')).toBe('km')
  })

  it('each app knows the other’s address', () => {
    expect(originFor('en', 'https://example.com')).toBe('https://en.example.com')
    expect(originFor('km', 'https://en.example.com')).toBe('https://example.com')
    expect(originFor('en', 'https://en.example.com')).toBe('https://en.example.com')
    expect(originFor('en', 'http://localhost:8787')).toBe('http://en.localhost:8787')
    expect(originFor('en', 'https://staging.example.com')).toBe('https://en.staging.example.com')
  })

  it('a card belongs to one course by its id', () => {
    expect(isCourseCard('en-hello:listen', 'en')).toBe(true)
    expect(isCourseCard('en-hello:listen', 'km')).toBe(false)
    expect(isCourseCard('hello:listen', 'km')).toBe(true)
    expect(isCourseCard('eaten-yet:say', 'en')).toBe(false)
  })

  it('the interface speaks the learner’s language', () => {
    expect(langOf('km')).toBe('en')
    expect(langOf('en')).toBe('km')
  })
})

describe('face', () => {
  it('Khmer Daily: the romanization is learned, the English is the meaning, the script comes along', () => {
    expect(face('km', { km: 'ញ៉ាំ បាយ នៅ?', r: 'nyam bai nov?', en: 'Have you eaten yet?' })).toEqual({
      target: 'nyam bai nov?',
      meaning: 'Have you eaten yet?',
      script: 'ញ៉ាំ បាយ នៅ?',
    })
  })
  it('English Daily: the English is learned, the Khmer is the meaning, no script line', () => {
    expect(face('en', { km: 'ចង់ទៅណា?', r: 'Where do you want to go?', en: 'Where do you want to go?' })).toEqual({
      target: 'Where do you want to go?',
      meaning: 'ចង់ទៅណា?',
    })
  })
})
