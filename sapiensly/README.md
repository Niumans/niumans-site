# Niumans on Sapiensly

`component.html` is the whole site (home and NiuBot) packed as one Sapiensly
component, built from the sources in this repository:

    python3 sapiensly/build.py . sapiensly/component.html

Images, fonts and the brand book are served beside the document as component
assets (`public/assets/*`), and the waitlist is recorded as a lead of the
landing.
