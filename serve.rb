#!/usr/bin/env ruby
# Minimal static HTTP server for local preview (avoids WEBrick FileHandler sendfile bug on macOS).
require 'webrick'

ROOT = File.expand_path(__dir__)
MIME = {
  '.html' => 'text/html; charset=utf-8',
  '.css' => 'text/css; charset=utf-8',
  '.js' => 'application/javascript; charset=utf-8',
  '.mjs' => 'application/javascript; charset=utf-8',
  '.webmanifest' => 'application/manifest+json; charset=utf-8',
  '.json' => 'application/json; charset=utf-8',
  '.svg' => 'image/svg+xml',
  '.png' => 'image/png',
  '.jpg' => 'image/jpeg',
  '.jpeg' => 'image/jpeg',
}

server = WEBrick::HTTPServer.new(Port: 8765, BindAddress: '0.0.0.0')
server.mount_proc('/') do |req, res|
  rel = req.path == '/' ? '/index.html' : req.path
  full = File.expand_path(File.join(ROOT, rel))
  if !full.start_with?(ROOT) || !File.file?(full)
    res.status = 404
    res.body = 'Not found'
  else
    data = File.binread(full)
    res.status = 200
    res['Content-Type'] = MIME[File.extname(full)] || 'application/octet-stream'
    res['Content-Length'] = data.bytesize.to_s
    res['Cache-Control'] = 'no-store'
    res.body = data
  end
end

trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }
server.start
