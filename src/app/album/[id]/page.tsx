'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Plus, ChevronLeft, Image as ImageIcon, Video, Upload, X, Check, ChevronRight, Save, Loader2, Trash2, Palette } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { openDB } from 'idb'
import { useAuth } from '@/context/auth-context'

const DB_NAME = 'seniors-albums-db'
const STORE_NAME = 'albums'

export default function AlbumDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [items, setItems] = useState<any[]>([])
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [coverImageId, setCoverImageId] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const { user } = useAuth()
  
  // Initialize Database
  const initDB = async () => {
    return openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      },
    })
  }

  // Load album state from IndexedDB for persistence
  useEffect(() => {
    const loadAlbumData = async () => {
      setIsLoading(true)
      try {
        const db = await initDB()
        const saved: any = await db.get(STORE_NAME, params.id as string)
        if (saved) {
          // Re-create URLs for File/Blob objects
          const itemsWithUrls = saved.items.map((item: any) => ({
            ...item,
            url: URL.createObjectURL(item.file)
          }))
          setItems(itemsWithUrls)
          setCoverImageId(saved.coverImageId || null)
        }
      } catch (e) {
        console.error('Failed to load album data from IndexedDB', e)
        toast.error('Failed to load images.')
      } finally {
        setIsLoading(false)
      }
    }
    loadAlbumData()
  }, [params.id])

  const saveAlbumToDB = async (updatedItems: any[], updatedCoverId: number | null) => {
    try {
      const db = await initDB()
      // Store raw Files/Blobs, not the temp URLs
      const itemsToSave = updatedItems.map(item => ({
        id: item.id,
        type: item.type,
        file: item.file
      }))
      await db.put(STORE_NAME, {
        items: itemsToSave,
        coverImageId: updatedCoverId
      }, params.id as string)
    } catch (e) {
      console.error('Failed to save to IndexedDB', e)
      toast.error('Failed to save changes.')
    }
  }

  const handleBatchUpload = async () => {
    if (selectedPhotos.length === 0 && !selectedVideo) return
    
    const newItems = [
      ...selectedPhotos.map(f => ({ 
        id: Math.random(), 
        type: 'photo', 
        file: f, 
        url: URL.createObjectURL(f) 
      })),
      ...(selectedVideo ? [{ 
        id: Math.random(), 
        type: 'video', 
        file: selectedVideo, 
        url: URL.createObjectURL(selectedVideo) 
      }] : [])
    ]
    
    const updatedItems = [...newItems, ...items]
    setItems(updatedItems)
    await saveAlbumToDB(updatedItems, coverImageId)
    
    setSelectedPhotos([])
    setSelectedVideo(null)
    setIsUploadOpen(false)
    toast.success('Added to album!')
  }

  const handleSetCover = async (id: number) => {
    setCoverImageId(id)
    await saveAlbumToDB(items, id)
    toast.success('Album cover updated!')
  }

  const handleSave = async () => {
    await saveAlbumToDB(items, coverImageId)
    toast.success('Album changes saved successfully!')
  }

  const handleDelete = async (id: number) => {
    const updatedItems = items.filter(item => item.id !== id)
    setItems(updatedItems)
    
    // If deleted item was the cover, reset cover
    const newCoverId = coverImageId === id ? null : coverImageId
    setCoverImageId(newCoverId)
    
    await saveAlbumToDB(updatedItems, newCoverId)
    toast.success('Item deleted successfully!')
  }

  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([])
  const [selectedVideo, setSelectedVideo] = useState<File | null>(null)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    setSelectedPhotos([...selectedPhotos, ...files])
  }

  const handleVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setSelectedVideo(file)
  }

  const navigateViewer = (dir: 'next' | 'prev') => {
    if (viewerIndex === null) return
    if (dir === 'next') {
      setViewerIndex((viewerIndex + 1) % items.length)
    } else {
      setViewerIndex((viewerIndex - 1 + items.length) % items.length)
    }
  }

  const selectedItem = viewerIndex !== null ? items[viewerIndex] : null

  return (
    <div className="container mx-auto py-8 px-4">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-12">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-full">
            <ChevronLeft size={24} />
          </Button>
          <div>
            <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">Album Details</h1>
            <p className="text-slate-500 font-medium">{items.length} memories captured</p>
          </div>
        </div>

        <div className="flex gap-3">
          {user?.isAdmin && (
            <>
              <Button 
                onClick={() => router.push(`/album/${params.id}/design-cover`)}
                variant="outline"
                className="h-12 px-6 rounded-full border-2 border-orange-500 text-orange-500 hover:bg-orange-50"
              >
                <Palette size={20} className="mr-2" />
                Design Cover
              </Button>
              <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-orange-500 hover:bg-orange-600 h-12 px-8 rounded-full shadow-lg shadow-orange-200">
                    <Plus size={20} className="mr-2" />
                    Add Photos & Videos
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Add to Album</DialogTitle>
                  </DialogHeader>
                  <div className="py-6 space-y-6">
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <h4 className="font-semibold text-slate-700">Photos</h4>
                        <span className="text-xs font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded">{selectedPhotos.length} selected</span>
                      </div>
                      <div className="grid grid-cols-4 gap-3">
                        {selectedPhotos.map((p, i) => (
                          <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-slate-100 border-2 border-white shadow-sm">
                            <img src={URL.createObjectURL(p)} className="w-full h-full object-cover" />
                            <button onClick={() => setSelectedPhotos(selectedPhotos.filter((_, idx) => idx !== i))} className="absolute top-1 right-1 p-1 bg-white/90 rounded-full text-red-500 shadow-sm">
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                        <label className="aspect-square rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 transition-all hover:border-orange-400 group">
                          <Plus size={24} className="text-slate-300 group-hover:text-emerald-500 transition-colors" />
                          <input type="file" multiple accept="image/*" className="hidden" onChange={handlePhotoSelect} />
                        </label>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <h4 className="font-semibold text-slate-700">Videos</h4>
                      {selectedVideo ? (
                        <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-900 flex items-center justify-center group border-4 border-white shadow-md">
                          <Video size={48} className="text-white/20" />
                          <p className="absolute bottom-4 left-4 text-white text-xs font-bold bg-black/40 px-3 py-1.5 rounded-full backdrop-blur-sm truncate max-w-[80%]">{selectedVideo.name}</p>
                          <button onClick={() => setSelectedVideo(null)} className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/40 rounded-full text-white backdrop-blur-md transition-colors">
                            <X size={18} />
                          </button>
                        </div>
                      ) : (
                        <label className="w-full h-32 rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 transition-all hover:border-orange-400 group">
                          <Video size={28} className="text-slate-300 group-hover:text-orange-500 transition-colors mb-2" />
                          <span className="text-sm text-slate-400 font-medium">Select Videos</span>
                          <input type="file" multiple accept="video/*" className="hidden" onChange={handleVideoSelect} />
                        </label>
                      )}
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="ghost" onClick={() => setIsUploadOpen(false)} className="rounded-full">Cancel</Button>
                    <Button onClick={handleBatchUpload} disabled={selectedPhotos.length === 0 && !selectedVideo} className="bg-orange-500 hover:bg-orange-600 px-10 rounded-full">
                      Add Selected
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </>
          )}
        </div>
      </header>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-40 gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-orange-500" />
          <p className="text-slate-400 font-medium">Loading your memories...</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
            {items.map((item, i) => (
              <div key={item.id} className="group relative aspect-square rounded-3xl overflow-hidden bg-white border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-300">
                {item.type === 'photo' ? (
                  <img 
                    src={item.url} 
                    className="w-full h-full object-cover transition-transform group-hover:scale-110 cursor-pointer" 
                    onClick={() => setViewerIndex(i)}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-900 cursor-pointer" onClick={() => setViewerIndex(i)}>
                    <Video className="text-white/40 group-hover:text-white/60 transition-colors" size={40} />
                  </div>
                )}
                
                {user?.isAdmin && item.type === 'photo' && (
                  <button 
                    onClick={() => handleSetCover(item.id)}
                    className={cn(
                      "absolute top-3 left-3 p-2 rounded-full backdrop-blur-md transition-all opacity-0 group-hover:opacity-100 shadow-lg",
                      coverImageId === item.id ? "bg-emerald-500 text-white opacity-100" : "bg-white/80 text-slate-600 hover:bg-white"
                    )}
                  >
                    <Check size={14} className={coverImageId === item.id ? "block" : "hidden group-hover:block"} />
                    {coverImageId === item.id && <span className="absolute -right-12 top-1.5 bg-emerald-500 text-white text-[8px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap uppercase tracking-tighter">Cover</span>}
                  </button>
                )}
                        
                {user?.isAdmin && (
                  <div className="absolute top-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity md:opacity-100">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={handleSave} 
                      className="h-8 w-8 bg-white/80 hover:bg-white text-emerald-600 rounded-full shadow-sm"
                    >
                      <Save size={14} />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => handleDelete(item.id)} 
                      className="h-8 w-8 bg-red-500/90 hover:bg-red-600 text-white rounded-full shadow-sm"
                    >
                      <X size={16} />
                    </Button>
                  </div>
                )}
                        
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
              </div>
            ))}
            {items.length === 0 && (
              <div className="col-span-full py-40 text-center bg-white rounded-[40px] border-2 border-dashed border-slate-100">
                <div className="mx-auto w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                  <ImageIcon className="text-slate-200" size={48} />
                </div>
                <h3 className="text-slate-800 text-xl font-bold">Your album is ready!</h3>
                <p className="text-slate-400 mt-2">Add your first photos or videos to start your collection.</p>
              </div>
            )}
          </div>

          <AnimatePresence>
            {viewerIndex !== null && selectedItem && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-4 backdrop-blur-xl"
              >
                <button onClick={() => setViewerIndex(null)} className="absolute top-8 right-8 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-[110]">
                  <X size={32} />
                </button>
                
                <button onClick={() => navigateViewer('prev')} className="absolute left-8 p-4 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-[110] group">
                  <ChevronLeft size={48} className="group-hover:-translate-x-1 transition-transform" />
                </button>
                
                <button onClick={() => navigateViewer('next')} className="absolute right-8 p-4 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-[110] group">
                  <ChevronRight size={48} className="group-hover:translate-x-1 transition-transform" />
                </button>

                <motion.div 
                  key={viewerIndex}
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", damping: 25, stiffness: 200 }}
                  className="relative max-w-7xl max-h-[90vh] w-full h-full flex items-center justify-center"
                >
                  {selectedItem.type === 'photo' ? (
                    <img src={selectedItem.url} className="max-w-full max-h-full object-contain rounded-xl shadow-2xl" />
                  ) : (
                    <video src={selectedItem.url} controls autoPlay className="max-w-full max-h-full rounded-xl shadow-2xl" />
                  )}
                  
                  <div className="absolute bottom-[-60px] flex items-center gap-6 text-white/50 font-bold uppercase tracking-[0.2em] text-sm">
                    <span>Memory {viewerIndex + 1} / {items.length}</span>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  )
}
