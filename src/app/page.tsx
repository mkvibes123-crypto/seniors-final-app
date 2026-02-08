'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { format } from 'date-fns'
import { CalendarIcon, Upload, X, Smile } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { motion } from 'framer-motion'

interface ProfileData {
  id: number
  photo: File | null
  signature: File | null
  name: string
  dob: Date | undefined
  description: string
}

// Helper function to convert File to Base64 for storage
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });
};

// Helper function to convert Base64 back to File
const base64ToFile = async (base64: string, filename: string, mimeType: string): Promise<File> => {
  const res = await fetch(base64);
  const blob = await res.blob();
  return new File([blob], filename, { type: mimeType });
};

export default function HomePage() {
  // Load profiles from localStorage on initial render
  const loadProfilesFromStorage = async (): Promise<ProfileData[]> => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('profiles');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          const profilesWithFiles = await Promise.all(parsed.map(async (profile: any) => {
            let photoFile: File | null = null;
            let signatureFile: File | null = null;
            
            // If photo data exists in storage, recreate the File object
            if (profile.storedPhotoData) {
              try {
                const photoBlob = await fetch(profile.storedPhotoData).then(r => r.blob());
                photoFile = new File([photoBlob], `photo_${profile.id}.jpg`, { type: photoBlob.type });
              } catch (e) {
                console.error('Error recreating photo file:', e);
              }
            }
            
            // If signature data exists in storage, recreate the File object
            if (profile.storedSignatureData) {
              try {
                const signatureBlob = await fetch(profile.storedSignatureData).then(r => r.blob());
                signatureFile = new File([signatureBlob], `signature_${profile.id}.jpg`, { type: signatureBlob.type });
              } catch (e) {
                console.error('Error recreating signature file:', e);
              }
            }
            
            return {
              ...profile,
              photo: photoFile,
              signature: signatureFile,
              dob: profile.dob ? new Date(profile.dob) : undefined,
            };
          }));
          
          return profilesWithFiles;
        } catch (e) {
          console.error('Error parsing stored profiles:', e);
        }
      }
    }
    
    // Return default profiles if no stored data
    return Array.from({ length: 10 }, (_, i) => ({
      id: i + 1,
      photo: null,
      signature: null,
      name: '',
      dob: undefined,
      description: '',
    }));
  };

  const [profiles, setProfiles] = useState<ProfileData[]>([]);
  
  // Load profiles on component mount
  useEffect(() => {
    const loadProfiles = async () => {
      const loadedProfiles = await loadProfilesFromStorage();
      setProfiles(loadedProfiles);
    };
    
    loadProfiles();
  }, []);

  // Effect to save profiles to localStorage whenever they change
  useEffect(() => {
    const saveProfilesToStorage = async () => {
      // Create a copy of profiles including the image data as base64
      const profilesToSave = await Promise.all(profiles.map(async (profile) => {
        let storedPhotoData = null;
        let storedSignatureData = null;
        
        // Convert photo to base64 if it exists
        if (profile.photo) {
          try {
            storedPhotoData = await fileToBase64(profile.photo);
          } catch (e) {
            console.error('Error converting photo to base64:', e);
          }
        }
        
        // Convert signature to base64 if it exists
        if (profile.signature) {
          try {
            storedSignatureData = await fileToBase64(profile.signature);
          } catch (e) {
            console.error('Error converting signature to base64:', e);
          }
        }
        
        return {
          ...profile,
          storedPhotoData,
          storedSignatureData,
          photo: null, // Don't store the File object itself
          signature: null, // Don't store the File object itself
          dob: profile.dob ? profile.dob.toISOString() : undefined,
        };
      }));

      localStorage.setItem('profiles', JSON.stringify(profilesToSave));
    };

    if (profiles.length > 0) { // Only save if profiles are loaded
      saveProfilesToStorage();
    }
  }, [profiles]);

  const updateProfile = (id: number, data: Partial<ProfileData>) => {
    setProfiles(prev => prev.map(p => p.id === id ? { ...p, ...data } : p))
  }

  const handlePhotoUpload = (id: number, file: File | null) => {
    updateProfile(id, { photo: file })
  }

  const handleSignatureUpload = (id: number, file: File | null) => {
    updateProfile(id, { signature: file })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Force a save to localStorage
    const profilesToSave = await Promise.all(profiles.map(async (profile) => {
      let storedPhotoData = null;
      let storedSignatureData = null;
      
      // Convert photo to base64 if it exists
      if (profile.photo) {
        try {
          storedPhotoData = await fileToBase64(profile.photo);
        } catch (e) {
          console.error('Error converting photo to base64:', e);
        }
      }
      
      // Convert signature to base64 if it exists
      if (profile.signature) {
        try {
          storedSignatureData = await fileToBase64(profile.signature);
        } catch (e) {
          console.error('Error converting signature to base64:', e);
        }
      }
      
      return {
        ...profile,
        storedPhotoData,
        storedSignatureData,
        photo: null, // Don't store the File object itself
        signature: null, // Don't store the File object itself
        dob: profile.dob ? profile.dob.toISOString() : undefined,
      };
    }));

    localStorage.setItem('profiles', JSON.stringify(profilesToSave));
    toast.success('All profiles submitted successfully!')
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="container mx-auto py-8 px-4"
    >
      <header className="mb-8 text-center">
        <img 
          src="/homies-logo.png" 
          alt="Homies Logo" 
          className="w-32 h-32 object-contain mx-auto mb-6" 
        />
        <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">Member Profiles</h1>
        <p className="text-slate-500 mt-2 text-lg">Manage all 10 professional profiles in card view.</p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {profiles.map((profile) => (
            <Card key={profile.id} className="group border-none shadow-md hover:shadow-xl transition-all overflow-hidden bg-white">
              <CardHeader className="bg-gradient-to-br from-orange-50 to-slate-50 border-b p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-blue-900 text-white flex items-center justify-center font-bold text-xs">
                      {profile.id}
                    </div>
                    <CardTitle className="text-sm font-bold">Slot #{profile.id}</CardTitle>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                {/* Portrait Photo */}
                <div className="space-y-2">
                  <Label className="text-xs text-slate-500 font-bold uppercase">Portrait</Label>
                  <div className="relative group/photo w-full aspect-[3/4] rounded-xl border-2 border-dashed border-slate-200 hover:border-orange-400 transition-all bg-slate-50 overflow-hidden flex items-center justify-center">
                    {profile.photo ? (
                      <>
                        <img
                          src={URL.createObjectURL(profile.photo)}
                          alt={`Profile ${profile.id}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handlePhotoUpload(profile.id, null)}
                          className="absolute top-2 right-2 p-1 bg-red-500 rounded-full text-white shadow-md hover:bg-red-600 transition-colors z-10"
                        >
                          <X size={14} />
                        </button>
                      </>
                    ) : (
                      <label className="cursor-pointer flex flex-col items-center justify-center w-full h-full p-4 text-center">
                        <Upload size={24} className="text-slate-300 mb-2" />
                        <span className="text-[10px] text-slate-400 font-medium">Upload</span>
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={(e) => handlePhotoUpload(profile.id, e.target.files?.[0] || null)}
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* Name */}
                <div className="space-y-1.5">
                  <Label htmlFor={`name-${profile.id}`} className="text-xs">Full Name</Label>
                  <Input 
                    id={`name-${profile.id}`} 
                    placeholder="Enter name" 
                    value={profile.name}
                    onChange={(e) => updateProfile(profile.id, { name: e.target.value })}
                    className="h-9 text-sm"
                  />
                </div>

                {/* Date of Birth */}
                <div className="space-y-1.5">
                  <Label className="text-xs">Date of Birth</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full justify-start text-left font-normal h-9 text-xs",
                          !profile.dob && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-3 w-3" />
                        {profile.dob ? format(profile.dob, "PPP") : <span>Pick date</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={profile.dob}
                        onSelect={(date) => updateProfile(profile.id, { dob: date })}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <Label htmlFor={`desc-${profile.id}`} className="text-xs">Description</Label>
                  <Textarea
                    id={`desc-${profile.id}`}
                    placeholder="Type here... (Emojis allowed 😃)"
                    className="h-24 resize-none text-xs leading-relaxed"
                    value={profile.description}
                    onChange={(e) => updateProfile(profile.id, { description: e.target.value })}
                  />
                </div>

                {/* Signature */}
                <div className="space-y-2">
                  <Label className="text-xs text-slate-500 font-bold uppercase">Signature</Label>
                  <div className="relative group/sig w-full aspect-[2/1] rounded-lg border-2 border-dashed border-slate-200 hover:border-orange-400 transition-all bg-slate-50 overflow-hidden flex items-center justify-center">
                    {profile.signature ? (
                      <>
                        <img
                          src={URL.createObjectURL(profile.signature)}
                          alt="Signature"
                          className="w-full h-full object-contain p-2"
                        />
                        <button
                          type="button"
                          onClick={() => handleSignatureUpload(profile.id, null)}
                          className="absolute top-1 right-1 p-1 bg-red-500 rounded-full text-white shadow-md hover:bg-red-600 transition-colors z-10"
                        >
                          <X size={12} />
                        </button>
                      </>
                    ) : (
                      <label className="cursor-pointer flex flex-col items-center justify-center w-full h-full p-3 text-center">
                        <Upload size={18} className="text-slate-300 mb-1" />
                        <span className="text-[9px] text-slate-400 font-medium">Landscape</span>
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={(e) => handleSignatureUpload(profile.id, e.target.files?.[0] || null)}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex justify-center pb-24 sticky bottom-8">
          <Button type="submit" size="lg" className="bg-orange-500 hover:bg-orange-600 px-16 shadow-xl hover:shadow-orange-200 transition-all py-6 text-base rounded-full font-bold">
            Save All 10 Profiles
          </Button>
        </div>
      </form>
    </motion.div>
  )
}
