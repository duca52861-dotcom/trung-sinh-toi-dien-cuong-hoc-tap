"""Bake a periodic 96³ fractal density field. Packed planes are one lossless WebP.
The volume is advected in the tunnel shader, never played as film frames."""
import numpy as np
from pathlib import Path
from PIL import Image
N=96;rand=np.random.default_rng(928777)
def noise(k):
 table=rand.random((k,k,k),dtype=np.float32)
 u=np.arange(N)*k/N;i=np.int32(u);j=(i+1)%k
 w=np.float32(u-i);w=w*w*(3-2*w)
 a=table[i,:,:]*(1-w[:,None,None])+table[j,:,:]*w[:,None,None]
 b=a[:,i,:]*(1-w[None,:,None])+a[:,j,:]*w[None,:,None]
 return b[:,:,i]*(1-w)+b[:,:,j]*w
def channel(bands):
 density=sum(noise(k)*weight for k,weight in bands);density=(density-density.mean())/density.std()
 return np.uint8(255*np.clip(.51+density*.183,0,1))
f=channel([(4,1),(8,.59),(16,.34),(32,.189),(64,.125),(96,.065)])
g=np.roll(np.swapaxes(f,0,1),(31,17,7),axis=(0,1,2))
h=channel([(7,1),(14,.63),(28,.37),(56,.19),(96,.084)])
v=np.stack([f,g,h],-1)
img=Image.fromarray(v.reshape(8,12,N,N,3).transpose(0,2,1,3,4).reshape(N*8,N*12,3))
img.save(Path('web/assets/flight/ion.webp'),lossless=True,method=4)
