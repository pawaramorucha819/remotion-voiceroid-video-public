import { useEpisodeStore } from './store/episodeStore'
import { FileLoader } from './components/FileLoader'
import { JsonTree } from './components/JsonTree'
import { Inspector } from './components/Inspector'
import { Preview } from './components/Preview'
import { Timeline } from './components/Timeline'
import { Toolbar } from './components/Toolbar'
import { AudioPlayer } from './components/AudioPlayer'

function App() {
  const { isLoaded } = useEpisodeStore()
  const leftPanelWidth = 280
  const rightPanelWidth = 320

  if (!isLoaded) {
    return <FileLoader />
  }

  return (
    <div className="h-screen flex flex-col bg-[var(--bg-primary)]">
      {/* Toolbar */}
      <Toolbar />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - JSON Tree */}
        <div
          className="flex-shrink-0 border-r border-[var(--border)] overflow-auto"
          style={{ width: leftPanelWidth }}
        >
          <JsonTree />
        </div>

        {/* Center - Preview */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-auto p-4">
            <Preview />
          </div>
          {/* Audio Player + Timeline */}
          <div className="border-t border-[var(--border)]">
            <AudioPlayer />
            <div className="h-32">
              <Timeline />
            </div>
          </div>
        </div>

        {/* Right Panel - Inspector */}
        <div
          className="flex-shrink-0 border-l border-[var(--border)] overflow-auto"
          style={{ width: rightPanelWidth }}
        >
          <Inspector />
        </div>
      </div>
    </div>
  )
}

export default App
