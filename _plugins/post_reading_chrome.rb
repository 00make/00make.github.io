# frozen_string_literal: true

require "cgi"
require "nokogiri"
require "uri"

# Build-time post reading chrome helpers:
# 1. `post_heading_anchors`: attaches accessible, focusable `#` permalink anchors
#    to h2-h4 headings inside `#markdown-content` without requiring inline scripts.
# 2. `post_auto_toc`: generates a nested table of contents when a post has 2 or more
#    h2-h4 headings (and returns an empty string otherwise).
module PostReadingChrome
  HEADING_SELECTOR = "h2, h3, h4"
  MIN_AUTO_TOC_HEADINGS = 2

  module_function

  def normalize_headings(fragment)
    used_ids = {}
    entries = []

    fragment.css(HEADING_SELECTOR).each_with_index do |node, index|
      raw_text = extract_heading_text(node)
      next if raw_text.empty?

      base_id = node["id"].to_s.strip
      base_id = generate_slug(raw_text, index + 1) if base_id.empty?

      unique_id = base_id
      if used_ids.key?(unique_id)
        suffix = used_ids[base_id]
        unique_id = "#{base_id}-#{suffix}"
        while used_ids.key?(unique_id)
          suffix += 1
          unique_id = "#{base_id}-#{suffix}"
        end
        used_ids[base_id] = suffix + 1
      else
        used_ids[base_id] = 1
      end
      used_ids[unique_id] ||= 1

      node["id"] = unique_id

      entries << {
        node: node,
        id: unique_id,
        text: raw_text,
        level: node.name.delete("h").to_i,
        skip_toc: skip_toc?(node)
      }
    end

    entries
  end

  def extract_heading_text(node)
    clone = node.dup
    clone.css(".af-heading-anchor, .anchor").remove
    clone.text.to_s.gsub(/\s+/, " ").strip
  end

  def skip_toc?(node)
    return true if node.classes.include?("no_toc")

    node.ancestors.any? { |ancestor| ancestor.respond_to?(:classes) && ancestor.classes.include?("no_toc_section") }
  end

  def generate_slug(text, fallback_index)
    slug = text.downcase.gsub(/[^\p{Alnum}\p{Han}\-_ ]+/, "").strip.gsub(/\s+/, "-")
    slug.empty? ? "section-#{fallback_index}" : slug
  end

  def build_toc_items(entries)
    return +"" if entries.empty?

    html = +""
    min_level = entries.map { |entry| entry[:level] }.min
    i = 0

    while i < entries.length
      entry = entries[i]
      if entry[:level] == min_level
        href = "##{URI.encode_uri_component(entry[:id])}"
        label = CGI.escapeHTML(entry[:text])
        html << %(<li class="toc-entry toc-h#{entry[:level]}"><a href="#{href}">#{label}</a>)

        nested = []
        j = i + 1
        while j < entries.length && entries[j][:level] > min_level
          nested << entries[j]
          j += 1
        end

        unless nested.empty?
          html << %(\n<ul>\n#{build_toc_items(nested)}</ul>\n)
          i += nested.length
        end

        html << "</li>\n"
      else
        nested = []
        j = i
        while j < entries.length && entries[j][:level] > min_level
          nested << entries[j]
          j += 1
        end
        html << build_toc_items(nested)
        i += nested.length - 1
      end
      i += 1
    end

    html
  end

  def add_heading_anchors(html, anchor_label = nil)
    return html if html.nil? || html.to_s.empty?

    fragment = Nokogiri::HTML::DocumentFragment.parse(html.to_s)
    entries = normalize_headings(fragment)
    return html.to_s if entries.empty?

    label_prefix = anchor_label.to_s.strip
    label_prefix = "小节链接" if label_prefix.empty?

    entries.each do |entry|
      node = entry[:node]
      next if node.at_css(".af-heading-anchor, .anchor")

      anchor = Nokogiri::XML::Node.new("a", fragment.document)
      anchor["class"] = "af-heading-anchor anchor"
      anchor["href"] = "##{entry[:id]}"
      anchor["aria-label"] = "#{label_prefix}：#{entry[:text]}"
      anchor["data-pagefind-ignore"] = ""
      anchor.content = "#"
      node.add_child(anchor)
    end

    fragment.to_html
  end

  def build_auto_toc(html)
    return "" if html.nil? || html.to_s.empty?

    fragment = Nokogiri::HTML::DocumentFragment.parse(html.to_s)
    entries = normalize_headings(fragment).reject { |entry| entry[:skip_toc] }
    return "" if entries.length < MIN_AUTO_TOC_HEADINGS

    %(<ul id="toc" class="section-nav">\n#{build_toc_items(entries)}</ul>)
  end
end

module Jekyll
  module PostReadingChromeFilters
    def post_heading_anchors(html, anchor_label = nil)
      PostReadingChrome.add_heading_anchors(html, anchor_label)
    end

    def post_auto_toc(html)
      PostReadingChrome.build_auto_toc(html)
    end
  end
end

Liquid::Template.register_filter(Jekyll::PostReadingChromeFilters)
