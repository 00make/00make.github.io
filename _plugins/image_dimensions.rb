# frozen_string_literal: true

require "cgi"

module ImageDimensionsHelper
  CACHE = {}

  def self.dimensions_for(site_source, raw_path)
    return nil if raw_path.nil? || raw_path.empty?

    path_str = raw_path.to_s.strip
    return nil if path_str.start_with?("http://", "https://", "data:", "//")

    clean = path_str.split(/[?#]/, 2).first
    clean = CGI.unescape(clean) if clean.include?("%")
    rel = clean.sub(%r{\A/+}, "")
    full_path = File.expand_path(rel, site_source)
    return nil unless full_path.start_with?(File.expand_path(site_source))
    return nil unless File.file?(full_path)

    CACHE[full_path] ||= read_dimensions(full_path)
  end

  def self.read_dimensions(file_path)
    File.open(file_path, "rb") do |io|
      header = io.read(32)
      return nil if header.nil? || header.bytesize < 10

      if header.start_with?("\x89PNG\r\n\x1a\n".b)
        return header.byteslice(16, 8).unpack("NN")
      elsif header.start_with?("GIF87a".b, "GIF89a".b)
        return header.byteslice(6, 4).unpack("vv")
      elsif header.start_with?("RIFF".b) && header.byteslice(8, 4) == "WEBP".b
        return read_webp_dimensions(io)
      elsif header.byteslice(0, 2) == "\xFF\xD8".b
        return read_jpeg_dimensions(io)
      end
    end
    nil
  rescue StandardError
    nil
  end

  def self.read_webp_dimensions(io)
    io.rewind
    data = io.read(40)
    return nil if data.nil? || data.bytesize < 30

    chunk = data.byteslice(12, 4)
    case chunk
    when "VP8 "
      w = (data.getbyte(26) | (data.getbyte(27) << 8)) & 0x3FFF
      h = (data.getbyte(28) | (data.getbyte(29) << 8)) & 0x3FFF
      [w, h]
    when "VP8L"
      bits = data.byteslice(21, 4).unpack1("V")
      w = (bits & 0x3FFF) + 1
      h = ((bits >> 14) & 0x3FFF) + 1
      [w, h]
    when "VP8X"
      w = (data.getbyte(24) | (data.getbyte(25) << 8) | (data.getbyte(26) << 16)) + 1
      h = (data.getbyte(27) | (data.getbyte(28) << 8) | (data.getbyte(29) << 16)) + 1
      [w, h]
    end
  end

  def self.read_jpeg_dimensions(io)
    io.rewind
    io.read(2) # skip SOI
    orientation = 1

    while (byte = io.getbyte)
      next unless byte == 0xFF

      marker = io.getbyte
      marker = io.getbyte while marker == 0xFF
      break if marker.nil? || marker == 0xD9 || marker == 0xDA

      if marker == 0x01 || (marker >= 0xD0 && marker <= 0xD8)
        next
      end

      len_bytes = io.read(2)
      break if len_bytes.nil? || len_bytes.bytesize < 2

      seg_len = len_bytes.unpack1("n")
      break if seg_len < 2

      if marker == 0xE1 # APP1 (EXIF)
        seg = io.read(seg_len - 2)
        orient = parse_exif_orientation(seg)
        orientation = orient if orient
      elsif [0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF].include?(marker)
        sof = io.read(seg_len - 2)
        return nil if sof.nil? || sof.bytesize < 5

        h, w = sof.byteslice(1, 4).unpack("nn")
        return [5, 6, 7, 8].include?(orientation) ? [h, w] : [w, h]
      else
        io.seek(seg_len - 2, IO::SEEK_CUR)
      end
    end
    nil
  end

  def self.parse_exif_orientation(seg)
    return nil if seg.nil? || !seg.start_with?("Exif\x00\x00".b)

    tiff = seg.byteslice(6..-1)
    return nil if tiff.nil? || tiff.bytesize < 8

    endian = tiff.byteslice(0, 2)
    short_fmt, long_fmt =
      case endian
      when "II" then %w[v V]
      when "MM" then %w[n N]
      else return nil
      end

    ifd_offset = tiff.byteslice(4, 4).unpack1(long_fmt)
    return nil if ifd_offset.nil? || ifd_offset + 2 > tiff.bytesize

    entries = tiff.byteslice(ifd_offset, 2).unpack1(short_fmt)
    entries.times do |i|
      entry_offset = ifd_offset + 2 + (i * 12)
      break if entry_offset + 12 > tiff.bytesize

      tag = tiff.byteslice(entry_offset, 2).unpack1(short_fmt)
      if tag == 0x0112
        return tiff.byteslice(entry_offset + 8, 2).unpack1(short_fmt)
      end
    end
    nil
  end
end

module Jekyll
  module ImageDimensionsFilter
    def image_width(input)
      site = @context.registers[:site]
      dims = ImageDimensionsHelper.dimensions_for(site.source, input)
      dims ? dims[0] : nil
    end

    def image_height(input)
      site = @context.registers[:site]
      dims = ImageDimensionsHelper.dimensions_for(site.source, input)
      dims ? dims[1] : nil
    end
  end
end

Liquid::Template.register_filter(Jekyll::ImageDimensionsFilter)
