# frozen_string_literal: true

require "open3"

module ImageDimensionsFilter
  @cache = {}

  def self.dimensions_for(site_source, rel_path)
    return nil if rel_path.nil? || rel_path.empty?

    clean = rel_path.to_s.sub(%r{\A/+}, "")
    full_path = File.join(site_source, clean)
    return @cache[full_path] if @cache.key?(full_path)

    unless File.file?(full_path)
      @cache[full_path] = nil
      return nil
    end

    dims = read_with_identify(full_path) || read_basic_header(full_path)
    @cache[full_path] = dims
  end

  def self.read_with_identify(full_path)
    stdout, status = Open3.capture2("identify", "-auto-orient", "-format", "%w %h", "#{full_path}[0]")
    return nil unless status.success?

    parts = stdout.strip.split
    return nil unless parts.length == 2

    w = parts[0].to_i
    h = parts[1].to_i
    w.positive? && h.positive? ? [w, h] : nil
  rescue Errno::ENOENT
    nil
  end

  def self.read_basic_header(full_path)
    data = File.binread(full_path, 65_536)
    return nil if data.nil? || data.bytesize < 24

    # PNG
    if data.byteslice(0, 8) == "\x89PNG\r\n\x1a\n".b
      w, h = data.byteslice(16, 8).unpack("N2")
      return [w, h] if w.positive? && h.positive?
    end

    # GIF
    if data.byteslice(0, 6) =~ /\AGIF8[79]a\z/
      w, h = data.byteslice(6, 4).unpack("v2")
      return [w, h] if w.positive? && h.positive?
    end

    nil
  rescue StandardError
    nil
  end

  def image_width(path)
    site = @context.registers[:site]
    dims = ImageDimensionsFilter.dimensions_for(site.source, path)
    dims ? dims[0] : nil
  end

  def image_height(path)
    site = @context.registers[:site]
    dims = ImageDimensionsFilter.dimensions_for(site.source, path)
    dims ? dims[1] : nil
  end
end

Liquid::Template.register_filter(ImageDimensionsFilter)
