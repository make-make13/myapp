import { useState, useEffect } from 'react'
import { Music, Download, Zap, Settings } from 'lucide-react'

interface Profile {
  id: number
  firstName: string
  lastName: string
  trackCount: number
  folderName: string
  photoUrl: string
}

interface Analytics {
  totalProfiles: number
  totalTracks: number
  totalHours: number
  topArtists: Array<{ name: string; count: number }>
  gamesCreated: number
  comparisonsCount: number
}

function App() {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [vkUrl, setVkUrl] = useState('')
  const [fetching, setFetching] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      const [profilesRes, analyticsRes] = await Promise.all([
        fetch('/api/profiles'),
        fetch('/api/analytics')
      ])

      if (profilesRes.ok) {
        setProfiles(await profilesRes.json())
      }

      if (analyticsRes.ok) {
        setAnalytics(await analyticsRes.json())
      }
    } catch (err) {
      console.error('Failed to load data:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleFetchProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setFetching(true)

    try {
      const res = await fetch('/api/vk/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: vkUrl })
      })

      if (res.ok) {
        const result = await res.json()
        setVkUrl('')
        loadData()
      } else {
        const error = await res.json()
        alert(`Ошибка: ${error.error}`)
      }
    } catch (err) {
      alert(`Ошибка: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setFetching(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Music className="w-8 h-8 text-blue-400" />
            <h1 className="text-4xl font-bold text-white">Music Quiz Studio</h1>
          </div>
          <p className="text-slate-400">Создавайте музыкальные викторины из VK профилей</p>
        </div>

        {/* Fetch Profile Section */}
        <div className="bg-slate-800 rounded-lg p-6 mb-8 border border-slate-700">
          <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
            <Download className="w-5 h-5" />
            Загрузить профиль VK
          </h2>

          <form onSubmit={handleFetchProfile} className="flex gap-2">
            <input
              type="text"
              placeholder="https://vk.com/username или id12345"
              value={vkUrl}
              onChange={(e) => setVkUrl(e.target.value)}
              disabled={fetching}
              className="flex-1 px-4 py-2 bg-slate-700 border border-slate-600 rounded text-white placeholder-slate-400 focus:outline-none focus:border-blue-400"
            />
            <button
              type="submit"
              disabled={fetching || !vkUrl}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded font-medium transition-colors"
            >
              {fetching ? 'Загрузка...' : 'Загрузить'}
            </button>
          </form>
        </div>

        {/* Analytics */}
        {analytics && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
              <p className="text-slate-400 text-sm">Всего профилей</p>
              <p className="text-3xl font-bold text-white">{analytics.totalProfiles}</p>
            </div>
            <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
              <p className="text-slate-400 text-sm">Всего треков</p>
              <p className="text-3xl font-bold text-white">{analytics.totalTracks}</p>
            </div>
            <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
              <p className="text-slate-400 text-sm">Примерно часов музыки</p>
              <p className="text-3xl font-bold text-white">{analytics.totalHours}</p>
            </div>
            <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
              <p className="text-slate-400 text-sm">Создано игр</p>
              <p className="text-3xl font-bold text-white">{analytics.gamesCreated}</p>
            </div>
          </div>
        )}

        {/* Profiles List */}
        <div>
          <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
            <Settings className="w-6 h-6" />
            Загруженные профили
          </h2>

          {loading ? (
            <div className="text-center py-8">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-400"></div>
              <p className="text-slate-400 mt-2">Загрузка...</p>
            </div>
          ) : profiles.length === 0 ? (
            <div className="bg-slate-800 rounded-lg p-8 text-center border border-slate-700">
              <Music className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400">Профилей не найдено</p>
              <p className="text-slate-500 text-sm">Загрузите профиль VK выше</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {profiles.map((profile) => (
                <div key={profile.folderName} className="bg-slate-800 rounded-lg p-4 border border-slate-700 hover:border-blue-500 transition-colors">
                  {profile.photoUrl && (
                    <img
                      src={profile.photoUrl}
                      alt={profile.firstName}
                      className="w-full h-32 object-cover rounded mb-3"
                    />
                  )}
                  <h3 className="font-semibold text-white">
                    {profile.firstName} {profile.lastName}
                  </h3>
                  <p className="text-slate-400 text-sm">ID: {profile.id}</p>
                  <p className="text-blue-400 font-medium">{profile.trackCount} треков</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default App
