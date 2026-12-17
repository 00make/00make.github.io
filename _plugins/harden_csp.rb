# frozen_string_literal: true

require "digest"

# Post-processes built HTML pages that declare a Content-Security-Policy meta tag:
# 1. Replaces gem-emitted inline `<img onerror=...>` responsive srcset fallback
#    handlers with `data-responsive-fallback="true"` (handled by
#    `assets/js/responsive-img-fallback.js`) so CSP does not need `'unsafe-inline'`
#    or `'unsafe-hashes'`.
# 2. Computes SHA-256 hashes for all inline executable `<script>` blocks in each
#    page and appends them to the `script-src` directive of that page's CSP meta tag.
module HardenCsp
  CSP_META_REGEX = /(<meta\b[^>]*\bhttp-equiv=["']?Content-Security-Policy["']?[^>]*\bcontent=)(?:"([^"]*)"|'([^']*)')/i
  SCRIPT_TAG_REGEX = %r{<script\b([^>]*)>([\s\S]*?)</script>}i
  RESPONSIVE_ONERROR_REGEX =
    /\sonerror=(["'])this\.onerror=null;\s*document\.querySelectorAll\(['"]\.responsive-img-srcset['"]\)\.forEach\(function\s*\(n\)\s*\{\s*n\.remove\(\);\s*\}\);?\1/i
  EXECUTABLE_SCRIPT_TYPES = ["", "text/javascript", "application/javascript", "module"].freeze

  module_function

  def collect_inline_script_hashes(html)
    hashes = []
    html.scan(SCRIPT_TAG_REGEX) do |attrs, body|
      next if attrs.match?(/\bsrc\s*=/i)

      type_match = attrs.match(/\btype\s*=\s*(?:["']([^"']+)["']|([^\s>]+))/i)
      script_type = type_match ? (type_match[1] || type_match[2]).strip.downcase : ""
      next unless EXECUTABLE_SCRIPT_TYPES.include?(script_type)
      next if body.empty?

      normalized = body.encode(Encoding::UTF_8).gsub("\r\n", "\n")
      digest = Digest::SHA256.base64digest(normalized)
      token = "'sha256-#{digest}'"
      hashes << token unless hashes.include?(token)
    end
    hashes
  end

  def inject_script_hashes(csp_content, hashes)
    return csp_content if hashes.empty?

    hash_str = hashes.join(" ")
    if csp_content.match?(/\bscript-src\b/i)
      csp_content.sub(/(\bscript-src\b[^;]*)/i) { |directive| "#{directive.rstrip} #{hash_str}" }
    else
      "#{csp_content.rstrip.chomp(';')} ; script-src 'self' #{hash_str};"
    end
  end

  def process_html(html)
    return html unless html.match?(CSP_META_REGEX)

    updated = html.gsub(RESPONSIVE_ONERROR_REGEX, ' data-responsive-fallback="true"')
    hashes = collect_inline_script_hashes(updated)
    return updated if hashes.empty?

    updated.sub(CSP_META_REGEX) do
      prefix = Regexp.last_match(1)
      double_quoted = Regexp.last_match(2)
      single_quoted = Regexp.last_match(3)
      quote = double_quoted.nil? ? "'" : '"'
      content = double_quoted || single_quoted
      new_content = inject_script_hashes(content, hashes)
      "#{prefix}#{quote}#{new_content}#{quote}"
    end
  end
end

Jekyll::Hooks.register :site, :post_write do |site|
  Dir.glob(File.join(site.dest, "**", "*.html")).each do |path|
    html = File.read(path, encoding: Encoding::UTF_8)
    updated = HardenCsp.process_html(html)
    File.write(path, updated, encoding: Encoding::UTF_8) if updated != html
  end
end
