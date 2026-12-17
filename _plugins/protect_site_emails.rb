# frozen_string_literal: true

require "cgi"

# Ensures that when `protect_email: true` is enabled, gem-rendered surfaces
# (`jekyll-socials`, `al_folio_cv`, and `al_search`) never leak raw `mailto:`
# links or plain-text `user@host` addresses into built HTML files.
Jekyll::Hooks.register :site, :post_write do |site|
  next unless site.config["protect_email"] == true && defined?(AlEmailProtect)

  configured_emails = [
    site.data.dig("socials", "email"),
    site.data.dig("cv", "cv", "email"),
  ].compact.map { |v| v.to_s.strip }.reject(&:empty?).uniq

  mailto_anchor = %r{<a\b([^>]*?)href=(["'])mailto:([^"']+)\2([^>]*)>(.*?)</a>}im
  search_mailto_re = /window\.open\(["']mailto:([^"']+)["'],\s*["']_blank["']\);/i

  build_protected_anchor = lambda do |address, extra_attrs = "", inner_html = nil|
    parts = AlEmailProtect.split_address(address)
    return nil unless parts

    local, domain = parts
    attrs = extra_attrs.to_s.gsub(/\s+/, " ").strip
    if attrs =~ /\bclass=(["'])(.*?)\1/i
      existing_class = Regexp.last_match(2)
      merged_class = (existing_class.split + ["al-email-protect"]).uniq.join(" ")
      attrs = attrs.sub(/\bclass=(["'])(.*?)\1/i, %(class="#{AlEmailProtect.escape(merged_class)}"))
    else
      attrs = [%(class="al-email-protect"), attrs].reject(&:empty?).join(" ")
    end

    visible =
      if inner_html.nil? || inner_html.to_s.include?("@")
        %(<span class="al-email-text">#{AlEmailProtect.escape(local)}</span><span class="al-email-sep"> [at] </span>#{AlEmailProtect.domain_markup(domain)})
      else
        inner_html
      end

    %(<a href="#" #{attrs} data-eu="#{AlEmailProtect.escape(local)}" data-ed="#{AlEmailProtect.escape(domain)}">#{visible}</a>)
  end

  Dir.glob(File.join(site.dest, "**", "*.html")).each do |path|
    html = File.read(path, encoding: "UTF-8")
    updated = html.dup

    # 1. Rewrite any <a ... href="mailto:...">...</a> (e.g. from jekyll-socials)
    updated.gsub!(mailto_anchor) do |match|
      before = Regexp.last_match(1)
      raw_target = Regexp.last_match(3)
      after = Regexp.last_match(4)
      label = Regexp.last_match(5)
      address = AlEmailProtect.decode_target(raw_target)
      build_protected_anchor.call(address, "#{before} #{after}", label) || match
    end

    # 2. Rewrite al_search inline social-email handler to avoid raw mailto: in HTML
    updated.gsub!(search_mailto_re) do |match|
      raw_target = Regexp.last_match(1)
      address = AlEmailProtect.decode_target(raw_target)
      parts = AlEmailProtect.split_address(address)
      next match unless parts

      local_js = parts[0].inspect
      domain_js = parts[1].inspect
      %(var _el=document.querySelector(".al-email-protect");if(_el){_el.click();}else{var _a=[#{local_js},#{domain_js}].join(String.fromCharCode(64));if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(_a);}else{window.location.href="/press/#press-kit";}})
    end

    # 3. Replace any remaining plain-text configured email (e.g. al_folio_cv contact table)
    configured_emails.each do |email|
      next unless updated.include?(email)

      replacement = build_protected_anchor.call(email, %(title="点击复制邮箱"))
      next unless replacement

      updated.gsub!(email, replacement)
    end

    File.write(path, updated, encoding: "UTF-8") if updated != html
  end
end
