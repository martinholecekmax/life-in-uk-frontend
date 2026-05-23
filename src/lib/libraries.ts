export interface Library {
  id: string
  name: string
  questionCount: number
}

export const LIBRARIES: Library[] = [
  { id: 'england', name: 'Life in the UK', questionCount: 183 },
  { id: 'curated', name: 'Life in the UK (Curated)', questionCount: 183 },
]
