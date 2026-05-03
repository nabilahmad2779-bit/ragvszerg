import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import { Download, Film, Settings2, Upload, Video } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

// Helper to fetch the scripts and WASM to avoid CORS issues in some iframe environments
const toBlobURL = async (url: string, mimeType: string) => {
  const resp = await fetch(url);
  const blob = await resp.blob();
  return URL.createObjectURL(new Blob([blob], { type: mimeType }));
};

export default function App() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const ffmpegRef = useRef(new FFmpeg());
  
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [outputUrl, setOutputUrl] = useState<string>('');
  
  const [fps, setFps] = useState<number>(60);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<number>(0);
  const [log, setLog] = useState<string>('Ready.');

  const loadFFmpeg = async () => {
    setIsLoading(true);
    try {
      const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
      const ffmpeg = ffmpegRef.current;
      
      ffmpeg.on('log', ({ message }) => {
        console.log(message);
        setLog(message);
      });
      
      ffmpeg.on('progress', ({ progress }) => {
        setProgress(Math.max(0, Math.min(100, Math.round(progress * 100))));
      });

      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });
      setIsLoaded(true);
    } catch (err) {
      console.error(err);
      setLog('Failed to load FFmpeg. Check console for details.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Attempt to load FFmpeg on mount
    loadFFmpeg();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setVideoFile(file);
      const url = URL.createObjectURL(file);
      setVideoUrl(url);
      setOutputUrl('');
      setProgress(0);
      setLog('Video loaded. Ready to convert.');
    }
  };

  const processVideo = async () => {
    if (!videoFile || !isLoaded) return;
    
    setIsProcessing(true);
    setProgress(0);
    setOutputUrl('');
    
    try {
      const ffmpeg = ffmpegRef.current;
      const inputName = 'input.mp4';
      const outputName = 'output.mp4';

      setLog('Writing file to memory...');
      await ffmpeg.writeFile(inputName, await fetchFile(videoFile));

      setLog(`Starting conversion to ${fps} FPS...`);
      // We use the fps filter to duplicate or drop frames to hit the target framerate
      await ffmpeg.exec([
        '-i', inputName,
        '-filter:v', `fps=fps=${fps}`,
        '-c:a', 'copy', // Copy audio as-is to save time
        outputName
      ]);

      setLog('Reading output file...');
      const data = await ffmpeg.readFile(outputName);
      
      const url = URL.createObjectURL(
        new Blob([(data as Uint8Array).buffer], { type: 'video/mp4' })
      );
      setOutputUrl(url);
      setLog('Conversion complete!');
    } catch (err) {
      console.error(err);
      setLog('An error occurred during conversion.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col p-6 font-sans">
      <div className="max-w-4xl mx-auto w-full space-y-8">
        <header className="flex flex-col items-center space-y-4 py-8 border-b border-neutral-800">
          <div className="w-16 h-16 bg-blue-500/20 text-blue-400 rounded-2xl flex items-center justify-center">
            <Film size={32} />
          </div>
          <div className="text-center">
            <h1 className="text-3xl font-semibold tracking-tight">Frame Rate Booster</h1>
            <p className="text-neutral-400 mt-2">Increase your video's frame rate right in your browser</p>
          </div>
        </header>

        <main className="grid grid-cols-1 md:grid-cols-12 gap-8">
          
          {/* Controls & Status Sidebar */}
          <div className="md:col-span-4 space-y-6">
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-6">
              
              {!isLoaded ? (
                <div className="text-center py-6">
                  {isLoading ? (
                    <div className="text-blue-400 animate-pulse text-sm">Loading Engine...</div>
                  ) : (
                    <button 
                      onClick={loadFFmpeg}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium text-sm transition-colors"
                    >
                      Initialize Engine
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-green-500/10 text-green-400 text-sm py-2 px-3 rounded text-center font-medium border border-green-500/20">
                  Engine Ready
                </div>
              )}

              <div className="space-y-4">
                <label className="block">
                  <span className="text-sm font-medium text-neutral-300 block mb-2 flex items-center gap-2">
                    <Settings2 size={16} /> Target FPS
                  </span>
                  <select 
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    disabled={isProcessing}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-blue-500 transition-colors"
                  >
                    <option value={24}>24 FPS (Cinematic)</option>
                    <option value={30}>30 FPS (Standard)</option>
                    <option value={60}>60 FPS (Smooth)</option>
                    <option value={120}>120 FPS (Ultra Smooth)</option>
                  </select>
                </label>
              </div>

              <div>
                <label className="w-full cursor-pointer group">
                  <input type="file" accept="video/*" onChange={handleFileChange} disabled={isProcessing} className="hidden" />
                  <div className={`w-full py-3 px-4 rounded-xl border border-neutral-700 bg-neutral-800 flex items-center justify-center gap-2 text-sm font-medium transition-colors ${isProcessing ? 'opacity-50 cursor-not-allowed' : 'hover:bg-neutral-700 hover:border-neutral-600 cursor-pointer'}`}>
                    <Upload size={18} />
                    {videoFile ? 'Change Video' : 'Select Video'}
                  </div>
                </label>
              </div>

              <button
                onClick={processVideo}
                disabled={!videoFile || isProcessing || !isLoaded}
                className={`w-full py-3 px-4 rounded-xl flex items-center justify-center gap-2 text-sm font-medium transition-all ${
                  !videoFile || !isLoaded
                    ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed hidden'
                    : isProcessing
                      ? 'bg-blue-600/50 text-blue-200 cursor-not-allowed'
                      : 'bg-blue-600 text-white hover:bg-blue-500 hover:shadow-lg hover:shadow-blue-600/20'
                }`}
              >
                {isProcessing ? 'Processing...' : 'Boost Frame Rate'}
              </button>
            </div>

            {/* Status Panel */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
               <h3 className="text-sm font-medium text-neutral-400 mb-3 uppercase tracking-wider">Status Console</h3>
               <div className="font-mono text-xs text-neutral-500 break-all bg-neutral-950 p-3 rounded-lg border border-neutral-800 h-32 overflow-y-auto flex flex-col justify-end">
                  {log}
               </div>

               {isProcessing && (
                 <div className="mt-4 space-y-2">
                   <div className="flex justify-between text-xs font-mono text-blue-400">
                     <span>Progress</span>
                     <span>{progress}%</span>
                   </div>
                   <div className="w-full h-2 bg-neutral-950 rounded-full overflow-hidden border border-neutral-800">
                     <div 
                       className="h-full bg-blue-500 transition-all duration-300 ease-out" 
                       style={{ width: `${progress}%` }} 
                     />
                   </div>
                 </div>
               )}
            </div>
          </div>

          {/* Video Previews */}
          <div className="md:col-span-8 flex justify-center bg-neutral-900 border border-neutral-800 rounded-2xl p-6 min-h-[400px]">
             
             {!videoUrl ? (
                <div className="flex flex-col items-center justify-center text-neutral-600 h-full">
                  <Video size={48} className="mb-4 opacity-50" />
                  <p>Upload a video to preview</p>
                </div>
             ) : (
                <div className="flex border-4 w-full h-[600px] border-neutral-800 bg-black rounded-lg overflow-hidden relative">
                   {outputUrl ? (
                     <>
                        <video src={outputUrl} controls className="w-full h-full object-contain"></video>
                        <a 
                          href={outputUrl} 
                          download={`boosted-${fps}fps.mp4`}
                          className="absolute top-4 right-4 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white py-2 px-4 rounded-lg flex items-center gap-2 text-sm font-medium transition-colors"
                        >
                          <Download size={16} /> Save Output
                        </a>
                     </>
                   ) : (
                     <video src={videoUrl} controls className="w-full h-full object-contain"></video>
                   )}
                </div>
             )}
          </div>
          
        </main>
      </div>
    </div>
  );
}
