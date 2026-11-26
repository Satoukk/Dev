import { useState } from 'react'

function App() {
  const [message, setMessage] = useState('未接続')

  const checkDB = async () => {
    try {
      const response = await fetch('/api/v1/db-test')

      if (!response.ok) {
        throw new Error('API Error')
      }

      const data = await response.json()

      if (data.connected === 1) {
        setMessage('DB接続成功')
      } else {
        setMessage('DB接続失敗')
      }
    } catch {
      setMessage('DB接続失敗')
    }
  }

  return (
    <div>
      <h1>DevPath</h1>
      <button onClick={checkDB}>DB接続確認</button>
      <p>{message}</p>
    </div>
  )
}

export default App