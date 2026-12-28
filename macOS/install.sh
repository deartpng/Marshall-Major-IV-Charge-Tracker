#!/bin/bash
set -e
cp marshall_charge.py ~/marshall_charge.py
cp marshall_ui.js ~/marshall_ui.js

osacompile -e 'do shell script "python3 ~/marshall_charge.py"' -o "/Applications/Заряд Marshall.app"

jxa='ObjC.import("Cocoa"); var size=512, img=$.NSImage.alloc.initWithSize($.NSMakeSize(size,size)); img.lockFocus; var rect=$.NSBezierPath.bezierPathWithRoundedRectXRadiusYRadius($.NSMakeRect(22,22,size-44,size-44),104,104); $.NSColor.colorWithCalibratedWhiteAlpha(0.07,1).setFill; rect.fill; var white=$.NSColor.colorWithCalibratedWhiteAlpha(0.96,1); white.setStroke; rect.lineWidth=10; rect.stroke; var inner=$.NSBezierPath.bezierPathWithRoundedRectXRadiusYRadius($.NSMakeRect(42,42,size-84,size-84),84,84); $.NSColor.colorWithCalibratedWhiteAlpha(0.96,0.35).setStroke; inner.lineWidth=3; inner.stroke; var fm=$.NSFont.fontWithNameSize("Times-BoldItalic",92)||$.NSFont.fontWithNameSize("Georgia-BoldItalic",88), dm=$.NSMutableDictionary.alloc.init; dm.setObjectForKey(fm,$.NSFontAttributeName); dm.setObjectForKey(white,$.NSForegroundColorAttributeName); var fs=$.NSFont.fontWithNameSize("HelveticaNeue-Bold",34)||$.NSFont.boldSystemFontOfSize(34), ds=$.NSMutableDictionary.alloc.init; ds.setObjectForKey(fs,$.NSFontAttributeName); ds.setObjectForKey($.NSColor.colorWithCalibratedWhiteAlpha(0.85,1),$.NSForegroundColorAttributeName); ds.setObjectForKey(4.0,$.NSKernAttributeName); var sm=$.NSString.stringWithString("Marshall"), ss=$.NSString.stringWithString("MAJOR IV"), szm=sm.sizeWithAttributes(dm), szs=ss.sizeWithAttributes(ds), sy=(size-(szm.height+8+szs.height))/2; ss.drawAtPointWithAttributes($.NSMakePoint((size-szs.width)/2,sy),ds); sm.drawAtPointWithAttributes($.NSMakePoint((size-szm.width)/2,sy+szs.height+8),dm); img.unlockFocus; $.NSWorkspace.sharedWorkspace.setIconForFileOptions(img,"/Applications/Заряд Marshall.app",0);'
osascript -l JavaScript -e "$jxa"

mkdir -p ~/Library/LaunchAgents
cat << PLIST > ~/Library/LaunchAgents/local.marshall.charge.plist
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key><string>local.marshall.charge</string>
    <key>ProgramArguments</key><array><string>/usr/bin/python3</string><string>$HOME/marshall_charge.py</string><string>--background</string></array>
    <key>RunAtLoad</key><true/>
</dict>
</plist>
PLIST

launchctl unload ~/Library/LaunchAgents/local.marshall.charge.plist 2>/dev/null || true
launchctl load ~/Library/LaunchAgents/local.marshall.charge.plist
python3 ~/marshall_charge.py
echo "Установка завершена! Приложение «Заряд Marshall» добавлено в Программы."
