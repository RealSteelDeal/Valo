package photos

import "bytes"

// Kennungen der Metadaten-Segmente (wie stripMetadata/hasMetadata in photos.js ab P4-6).
var (
	jpegStart = []byte{0xFF, 0xD8, 0xFF}
	exifID    = []byte("Exif\x00")
	xmpID     = []byte("http://ns.adobe.com/xap/1.0/\x00")
	xmpExtID  = []byte("http://ns.adobe.com/xmp/extension/\x00")
	iptcID    = []byte("Photoshop 3.0\x00")
	iccID     = []byte("ICC_PROFILE\x00")
)

const (
	markerSOS  = 0xDA
	markerEOI  = 0xD9
	markerAPP1 = 0xE1
	markerAPP2 = 0xE2 // ICC-Profil (bleibt), sonst Mehrbild-Verzeichnis (MPF) oder FlashPix
	markerAPPD = 0xED // APP13: Photoshop/IPTC
	markerCOM  = 0xFE // Kommentar: freier Text
)

// HasMetadata prüft JPEG-Bytes auf Metadaten: im Kopf (Segmente bis zum Bilddaten-Beginn SOS) jedes APP1 mit Exif-
// oder XMP-Kennung, jedes APP13, jeden Kommentar (COM) und jedes APP2, das kein Farbprofil ist (Prüfung Server
// 23. 12. 2026, N12; (G): das Farbprofil gehört zum Bild, die Kodierer der Browser schreiben weder Kommentar noch
// Mehrbild-Verzeichnis); im Rest der Datei zusätzlich solche Segmente mit ihrer Kennung (eingebettete
// Bilder, etwa Mehrbild-Dateien, tragen eigene Exif-Daten; in Bilddaten kommt 0xFF nur vor 0x00 oder einem
// Restart-Marker vor, ein Treffer ist also ein echtes Segment). ok = false, wenn die Bytes kein lesbares JPEG sind.
func HasMetadata(b []byte) (meta, ok bool) {
	if !bytes.HasPrefix(b, jpegStart[:2]) {
		return false, false
	}
	i := 2
	for {
		if i+4 > len(b) || b[i] != 0xFF {
			return false, false
		}
		marker := b[i+1]
		if marker == 0xFF { // Füllbyte
			i++
			continue
		}
		if marker == markerSOS || marker == markerEOI {
			break
		}
		if (marker >= 0xD0 && marker <= 0xD7) || marker == 0x01 { // ohne Länge
			i += 2
			continue
		}
		n := int(b[i+2])<<8 | int(b[i+3])
		if n < 2 || i+2+n > len(b) {
			return false, false
		}
		seg := b[i+4 : i+2+n]
		if marker == markerAPPD || marker == markerCOM || (marker == markerAPP1 && metaID(seg)) ||
			(marker == markerAPP2 && !bytes.HasPrefix(seg, iccID)) {
			return true, true
		}
		i += 2 + n
	}
	return embeddedMeta(b[i:]), true
}

func metaID(seg []byte) bool {
	return bytes.HasPrefix(seg, exifID) || bytes.HasPrefix(seg, xmpID) || bytes.HasPrefix(seg, xmpExtID)
}

// embeddedMeta sucht Metadaten-Segmente mit ihrer Kennung irgendwo in den Bytes.
func embeddedMeta(b []byte) bool {
	for i := 0; i+4 < len(b); i++ {
		if b[i] != 0xFF {
			continue
		}
		seg := b[i+4:]
		switch b[i+1] {
		case markerAPP1:
			if metaID(seg) {
				return true
			}
		case markerAPPD:
			if bytes.HasPrefix(seg, iptcID) {
				return true
			}
		}
	}
	return false
}
