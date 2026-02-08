'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Plus, Folder, MoreVertical, Image as ImageIcon, Video, Loader2, Trash2, X } from 'lucide-react'
import Link from 'next/link'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import { openDB } from 'idb'
import { useAuth } from '@/context/auth-context'
import { cn } from '@/lib/utils'

const DB_NAME = 'seniors-albums-db'
const STORE_NAME = 'albums'
const META_STORE = 'album-list'

interface Album {
  id: string
  name: string
  itemCount: number
  coverUrl?: string
  coverDesign?: {
    backgroundId: number
    textOverlays: {
      title: string
      subtitle: string
      date: string
    }
    photoOverlays: Array<{
      id: string
      photoId: number
      shape: 'circle' | 'square'
      x: number
      y: number
      size: number
    }>
  }
  items?: any[]
}

export default function AlbumPage() {
  const [albums, setAlbums] = useState<Album[]>([])
  const [newAlbumName, setNewAlbumName] = useState('')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null)
  const { user } = useAuth()

  // Initialize Database
  const initDB = async () => {
    return openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE)
        }
      },
    })
  }

  // Load albums from DB
  useEffect(() => {
    const loadAlbums = async () => {
      setIsLoading(true)
      try {
        const db = await initDB()
        const savedList: any = await db.get(META_STORE, 'list') || []
        
        // Enhance list with actual counts and covers from the main store
        const detailedAlbums = await Promise.all(savedList.map(async (a: any) => {
          const data: any = await db.get(STORE_NAME, a.id)
          if (data && data.items) {
            let coverUrl = ''
            
            // Set main cover
            if (data.coverImageId) {
              const coverItem = data.items.find((i: any) => i.id === data.coverImageId)
              if (coverItem) coverUrl = URL.createObjectURL(coverItem.file)
            } else if (data.items.length > 0) {
              // Default to first photo as cover
              const firstPhoto = data.items.find((i: any) => i.type === 'photo')
              if (firstPhoto) coverUrl = URL.createObjectURL(firstPhoto.file)
            }
            
            return { 
              ...a, 
              itemCount: data.items.length,
              coverUrl,
              coverDesign: data.coverDesign,
              items: data.items
            }
          }
          return { ...a, itemCount: 0 }
        }))
        
        setAlbums(detailedAlbums)
      } catch (e) {
        console.error('Failed to load albums', e)
      } finally {
        setIsLoading(false)
      }
    }
    loadAlbums()
  }, [])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      // Check if the click is outside the dropdown menus
      const dropdownElements = document.querySelectorAll('.album-dropdown');
      const clickedInsideDropdown = Array.from(dropdownElements).some(el => 
        el.contains(event.target as Node)
      );
      
      if (!clickedInsideDropdown) {
        setOpenDropdownId(null);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, []);

  const handleCreateAlbum = async () => {
    if (!newAlbumName.trim()) return
    const newAlbum: Album = {
      id: Date.now().toString(),
      name: newAlbumName,
      itemCount: 0
    }
    
    const updatedAlbums = [newAlbum, ...albums]
    setAlbums(updatedAlbums)
    
    try {
      const db = await initDB()
      await db.put(META_STORE, updatedAlbums.map(a => ({ id: a.id, name: a.name })), 'list')
    } catch (e) {
      console.error('Failed to save album list', e)
    }

    setNewAlbumName('')
    setIsCreateOpen(false)
    toast.success('Album created successfully!')
  }

  const handleDeleteAlbum = async (albumId: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    const updatedAlbums = albums.filter(a => a.id !== albumId)
    setAlbums(updatedAlbums)
    
    try {
      const db = await initDB()
      // Remove album data
      await db.delete(STORE_NAME, albumId)
      // Update album list
      await db.put(META_STORE, updatedAlbums.map(a => ({ id: a.id, name: a.name })), 'list')
      toast.success('Album deleted successfully!')
    } catch (e) {
      console.error('Failed to delete album', e)
      toast.error('Failed to delete album.')
    }
  }

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="container mx-auto py-8 px-4"
    >
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Albums</h1>
          <p className="text-slate-500">Manage your collections and memories.</p>
        </div>
        
        {user?.isAdmin && (
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button className="bg-orange-500 hover:bg-orange-600">
                <Plus size={18} className="mr-2" />
                Create Album
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Album</DialogTitle>
              </DialogHeader>
              <div className="py-4 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="albumName">Album Name</Label>
                  <Input 
                    id="albumName" 
                    placeholder="Summer Vacation 2024" 
                    value={newAlbumName}
                    onChange={(e) => setNewAlbumName(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                <Button onClick={handleCreateAlbum} className="bg-orange-500 hover:bg-orange-600">Create</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </header>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-40 gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-orange-500" />
          <p className="text-slate-400 font-medium">Loading your albums...</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {albums.map((album) => (
            <div key={album.id} className="relative group">
              <Link href={`/album/${album.id}`}>
                <Card className="cursor-pointer border-none shadow-sm hover:shadow-md transition-all overflow-hidden bg-white">
                  <div className="aspect-square bg-slate-100 flex items-center justify-center relative overflow-hidden">
                    {album.coverDesign && album.items ? (
                      // Render custom designed cover
                      <div className="relative w-full h-full">
                        {/* Background Photo */}
                        {(() => {
                          const bgPhoto = album.items.find((i: any) => i.id === album.coverDesign?.backgroundId)
                          return bgPhoto ? (
                            <img 
                              src={URL.createObjectURL(bgPhoto.file)} 
                              alt="Background" 
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                          ) : null
                        })()}

                        {/* Photo Overlays */}
                        {album.coverDesign.photoOverlays.map((overlay: any) => {
                          const photo = album.items?.find((i: any) => i.id === overlay.photoId)
                          if (!photo) return null
                          // Convert fixed pixel size to percentage based on design canvas (assume 600px base)
                          const sizePercent = (overlay.size / 600) * 100
                          return (
                            <div
                              key={overlay.id}
                              className={cn(
                                "absolute overflow-hidden border border-white/70",
                                overlay.shape === 'circle' ? "rounded-full" : "rounded-md"
                              )}
                              style={{
                                left: `${overlay.x}%`,
                                top: `${overlay.y}%`,
                                width: `${sizePercent}%`,
                                height: `${sizePercent}%`,
                                transform: 'translate(-50%, -50%)'
                              }}
                            >
                              <img 
                                src={URL.createObjectURL(photo.file)} 
                                alt="Overlay" 
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )
                        })}

                        {/* Text Overlays */}
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none p-2">
                          {album.coverDesign.textOverlays.title && (
                            <h2 className="text-sm sm:text-base md:text-lg font-black text-white drop-shadow-2xl mb-1 text-center line-clamp-2">
                              {album.coverDesign.textOverlays.title}
                            </h2>
                          )}
                          {album.coverDesign.textOverlays.subtitle && (
                            <p className="text-[10px] sm:text-xs text-white/90 drop-shadow-lg text-center line-clamp-1">
                              {album.coverDesign.textOverlays.subtitle}
                            </p>
                          )}
                          {album.coverDesign.textOverlays.date && (
                            <p className="text-[8px] sm:text-[10px] text-white/80 drop-shadow-md mt-1 uppercase tracking-wider font-bold">
                              {album.coverDesign.textOverlays.date}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : album.coverUrl ? (
                      // Fallback to simple cover image
                      <img src={album.coverUrl} alt={album.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    ) : (
                      // Default folder icon
                      <Folder size={48} className="text-slate-300 group-hover:text-orange-500 transition-colors" />
                    )}
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-semibold text-slate-800 truncate">{album.name}</h3>
                    <div className="flex items-center gap-3 mt-1 text-slate-400 text-xs">
                      <span className="flex items-center gap-1"><ImageIcon size={12} /> {album.itemCount}</span>
                      <span className="flex items-center gap-1"><Video size={12} /> {Math.floor(album.itemCount / 4)}</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
              {user?.isAdmin && (
                <div className="absolute top-3 right-3 flex gap-1">
                  {/* Mobile menu button - always visible on mobile, with fallback on desktop */}
                  <div className="relative">
                    <button
                      type="button"
                      className="p-2 bg-slate-800/70 hover:bg-slate-900/80 rounded-full text-white shadow-lg z-10"
                      title="More options"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setOpenDropdownId(openDropdownId === album.id ? null : album.id);
                      }}
                    >
                      <MoreVertical size={16} />
                    </button>
                    
                    {/* Dropdown menu for mobile and desktop */}
                    {openDropdownId === album.id && (
                      <div className="album-dropdown absolute right-0 mt-1 w-32 bg-white rounded-md shadow-lg py-1 z-20 border">
                        <button
                          onClick={(e) => {
                            handleDeleteAlbum(album.id, e);
                            setOpenDropdownId(null); // Close dropdown after action
                          }}
                          className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 hover:text-red-700 border-b border-slate-100 last:border-b-0 flex items-center gap-2"
                        >
                          <X size={16} />
                          <span>Delete Album</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
          {albums.length === 0 && (
            <div className="col-span-full py-40 text-center bg-white rounded-[40px] border-2 border-dashed border-slate-100">
              <div className="mx-auto w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                <Folder className="text-slate-200" size={48} />
              </div>
              <h3 className="text-slate-800 text-xl font-bold">No albums yet</h3>
              <p className="text-slate-400 mt-2">Create your first album to start organizing memories.</p>
            </div>
          )}
        </div>
      )}
    </motion.div>
  )
}
